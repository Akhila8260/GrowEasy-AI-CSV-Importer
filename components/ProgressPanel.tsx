"use client";

import { Loader2, CheckCircle2, XCircle } from "lucide-react";

export interface BatchState {
  index: number;
  status: "pending" | "processing" | "done" | "failed";
}

export default function ProgressPanel({
  batches,
  totalBatches,
}: {
  batches: BatchState[];
  totalBatches: number;
}) {
  const done = batches.filter((b) => b.status === "done" || b.status === "failed").length;
  const pct = totalBatches > 0 ? Math.round((done / totalBatches) * 100) : 0;

  return (
    <div className="rounded-2xl border border-border bg-surface p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="font-display text-base font-semibold text-ink">Mapping your leads with AI</p>
          <p className="text-sm text-muted">
            Processing batch {done} of {totalBatches} — each batch is a separate, retry-safe AI call
          </p>
        </div>
        <span className="font-mono text-2xl font-semibold text-accent tabular-nums">{pct}%</span>
      </div>

      <div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {batches.map((b) => (
          <div
            key={b.index}
            title={`Batch ${b.index + 1}`}
            className={[
              "flex h-8 w-8 items-center justify-center rounded-md border font-mono text-[11px] transition-colors duration-300",
              b.status === "done" && "border-success/40 bg-success-bg text-success",
              b.status === "failed" && "border-danger/40 bg-danger-bg text-danger",
              b.status === "processing" && "border-accent/50 bg-accent/10 text-accent",
              b.status === "pending" && "border-border text-muted",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {b.status === "processing" ? (
              <Loader2 size={14} className="animate-spin" />
            ) : b.status === "done" ? (
              <CheckCircle2 size={14} />
            ) : b.status === "failed" ? (
              <XCircle size={14} />
            ) : (
              b.index + 1
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
