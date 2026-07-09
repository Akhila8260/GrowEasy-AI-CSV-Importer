import { NextRequest } from "next/server";
import { processCsvRows, BatchEvent } from "@/lib/batchProcessor";

export const maxDuration = 60; // allow enough headroom on Vercel for multiple AI batches

/**
 * Streams newline-delimited JSON events so the frontend can show live
 * "batch 3 of 8" progress instead of one long blocking spinner. The final
 * line is always a { type: "result", ...ExtractResponse } event.
 */
export async function POST(req: NextRequest) {
  let rows: Record<string, string>[];
  try {
    const body = await req.json();
    rows = body?.rows;
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return jsonError("Request must include a non-empty 'rows' array parsed from the CSV.", 400);
  }
  if (rows.length > 5000) {
    return jsonError("This file has too many rows for a single import (max 5000). Please split it.", 413);
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));

      try {
        const result = await processCsvRows(rows, (event: BatchEvent) => send(event));
        send({ type: "result", ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unexpected server error";
        send({ type: "error", message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ type: "error", message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
