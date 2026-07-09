import { extractBatch } from "@/lib/aiExtractor";
import { CrmRecord, ExtractResponse, SkippedRecord } from "@/types/crm";

const BATCH_SIZE = Number(process.env.AI_BATCH_SIZE) || 15;

export type BatchEvent =
  | { type: "batch_start"; batchIndex: number; totalBatches: number }
  | { type: "batch_done"; batchIndex: number; totalBatches: number; imported: number; skipped: number }
  | { type: "batch_failed"; batchIndex: number; totalBatches: number };

/**
 * Splits all rows into fixed-size batches and processes them concurrently
 * (with a small concurrency cap so we don't blow past API rate limits),
 * so large CSVs still return in reasonable time on a serverless function.
 * Emits progress events via onEvent so the caller can stream live status
 * ("batch 3 of 8...") back to the browser.
 */
export async function processCsvRows(
  rows: Record<string, string>[],
  onEvent?: (event: BatchEvent) => void
): Promise<ExtractResponse> {
  const batches: { rows: Record<string, string>[]; startIndex: number }[] = [];
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    batches.push({ rows: rows.slice(i, i + BATCH_SIZE), startIndex: i });
  }
  const totalBatches = batches.length;

  const CONCURRENCY = 3;
  const imported: CrmRecord[] = [];
  const skipped: SkippedRecord[] = [];
  let batchesFailed = 0;

  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const slice = batches.slice(i, i + CONCURRENCY);
    slice.forEach((_, idx) =>
      onEvent?.({ type: "batch_start", batchIndex: i + idx, totalBatches })
    );

    const results = await Promise.allSettled(
      slice.map((b) => extractBatch(b.rows, b.startIndex))
    );

    results.forEach((result, idx) => {
      const batch = slice[idx];
      const batchIndex = i + idx;
      if (result.status === "fulfilled") {
        imported.push(...result.value.imported);
        skipped.push(...result.value.skipped);
        onEvent?.({
          type: "batch_done",
          batchIndex,
          totalBatches,
          imported: result.value.imported.length,
          skipped: result.value.skipped.length,
        });
      } else {
        batchesFailed++;
        console.error(`[batchProcessor] Batch ${batchIndex} failed after retries:`, result.reason);
        // Whole batch failed after retries — mark every row in it as
        // skipped with a clear, honest reason rather than silently
        // dropping data.
        batch.rows.forEach((row, j) => {
          skipped.push({
            rowIndex: batch.startIndex + j,
            originalRow: row,
            reason: "AI processing failed for this batch after retries",
          });
        });
        onEvent?.({ type: "batch_failed", batchIndex, totalBatches });
      }
    });
  }

  skipped.sort((a, b) => a.rowIndex - b.rowIndex);

  return {
    imported,
    skipped,
    totalImported: imported.length,
    totalSkipped: skipped.length,
    totalBatches,
    batchesFailed,
  };
}

export function getBatchSize(): number {
  return BATCH_SIZE;
}
