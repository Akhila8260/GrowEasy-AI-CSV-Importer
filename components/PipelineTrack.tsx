"use client";

import { Check } from "lucide-react";

export type Stage = "upload" | "preview" | "processing" | "results";

const STAGES: { key: Stage; label: string; hint: string }[] = [
  { key: "upload", label: "Source CSV", hint: "Any layout" },
  { key: "preview", label: "Preview", hint: "No AI yet" },
  { key: "processing", label: "AI Mapping", hint: "Batch by batch" },
  { key: "results", label: "CRM Review", hint: "Import + skip" },
];

export default function PipelineTrack({
  stage,
  batchLabel,
}: {
  stage: Stage;
  batchLabel?: string;
}) {
  const activeIndex = STAGES.findIndex((s) => s.key === stage);

  return (
    <div className="w-full">
      <div className="relative flex items-start">
        {STAGES.map((s, i) => {
          const isDone = i < activeIndex;
          const isActive = i === activeIndex;
          return (
            <div key={s.key} className="flex flex-1 flex-col items-center last:flex-none">
              <div className="flex w-full items-center">
                <div
                  className={[
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs transition-colors duration-300",
                    isDone
                      ? "border-accent bg-accent text-accent-ink"
                      : isActive
                      ? "border-accent text-accent"
                      : "border-border text-muted",
                  ].join(" ")}
                >
                  {isDone ? <Check size={14} /> : i + 1}
                </div>
                {i < STAGES.length - 1 && (
                  <div className="mx-2 h-px flex-1 bg-border relative overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-accent transition-all duration-500"
                      style={{ width: isDone ? "100%" : "0%" }}
                    />
                  </div>
                )}
              </div>
              <div className="mt-2 text-center">
                <div
                  className={[
                    "font-display text-xs font-semibold tracking-wide",
                    isActive || isDone ? "text-ink" : "text-muted",
                  ].join(" ")}
                >
                  {s.label}
                </div>
                <div className="text-[11px] text-muted">
                  {isActive && stage === "processing" && batchLabel ? batchLabel : s.hint}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
