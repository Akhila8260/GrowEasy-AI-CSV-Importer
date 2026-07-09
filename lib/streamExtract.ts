import { ExtractResponse } from "@/types/crm";
import { BatchEvent } from "@/lib/batchProcessor";

type StreamLine = BatchEvent | { type: "result" } & ExtractResponse | { type: "error"; message: string };

export async function streamExtract(
  rows: Record<string, string>[],
  onEvent: (event: BatchEvent) => void
): Promise<ExtractResponse> {
  const res = await fetch("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows }),
  });

  if (!res.ok || !res.body) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      // ignore, keep default message
    }
    throw new Error(message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResult: ExtractResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      const parsed: StreamLine = JSON.parse(line);
      if (parsed.type === "result") {
        const full = parsed as { type: string } & ExtractResponse;
        finalResult = {
          imported: full.imported,
          skipped: full.skipped,
          totalImported: full.totalImported,
          totalSkipped: full.totalSkipped,
          totalBatches: full.totalBatches,
          batchesFailed: full.batchesFailed,
        };
      } else if (parsed.type === "error") {
        throw new Error((parsed as { message: string }).message);
      } else {
        onEvent(parsed as BatchEvent);
      }
    }
  }

  if (!finalResult) throw new Error("Stream ended without a final result.");
  return finalResult;
}
