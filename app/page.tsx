"use client";

import { useMemo, useState } from "react";
import { UploadCloud, Download, RotateCcw, AlertTriangle, Sparkles } from "lucide-react";
import UploadZone from "@/components/UploadZone";
import DataTable, { DataTableColumn } from "@/components/DataTable";
import PipelineTrack, { Stage } from "@/components/PipelineTrack";
import ProgressPanel, { BatchState } from "@/components/ProgressPanel";
import StatCard from "@/components/StatCard";
import ThemeToggle from "@/components/ThemeToggle";
import { parseCsvFile, ParsedCsv } from "@/lib/csvParser";
import { streamExtract } from "@/lib/streamExtract";
import { downloadCrmRecordsAsCsv, downloadSkippedAsCsv } from "@/lib/csvExport";
import { CRM_FIELDS, ExtractResponse } from "@/types/crm";
import { BatchEvent } from "@/lib/batchProcessor";

export default function Home() {
  const [stage, setStage] = useState<Stage>("upload");
  const [parsed, setParsed] = useState<ParsedCsv | null>(null);
  const [batches, setBatches] = useState<BatchState[]>([]);
  const [totalBatches, setTotalBatches] = useState(0);
  const [result, setResult] = useState<ExtractResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resultsTab, setResultsTab] = useState<"imported" | "skipped">("imported");

  const previewColumns: DataTableColumn[] = useMemo(
    () => (parsed ? parsed.headers.map((h) => ({ key: h, label: h, width: 200 })) : []),
    [parsed]
  );

  const crmColumns: DataTableColumn[] = useMemo(
    () => CRM_FIELDS.map((f) => ({ key: f.key, label: f.label, width: f.key === "crm_note" || f.key === "description" ? 260 : 170 })),
    []
  );

  const skippedColumns: DataTableColumn[] = useMemo(() => {
    if (!parsed) return [];
    return [
      ...parsed.headers.map((h) => ({ key: h, label: h, width: 200 })),
      { key: "__reason", label: "Skip Reason", width: 260 },
    ];
  }, [parsed]);

  async function handleFile(file: File) {
    setError(null);
    try {
      const csv = await parseCsvFile(file);
      setParsed(csv);
      setStage("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not parse this CSV file.");
    }
  }

  async function handleConfirm() {
    if (!parsed) return;
    setError(null);
    setStage("processing");
    setBatches([]);
    setTotalBatches(0);

    try {
      const res = await streamExtract(parsed.rows, (event: BatchEvent) => {
        setTotalBatches(event.totalBatches);
        setBatches((prev) => {
          const next = [...prev];
          while (next.length < event.totalBatches) {
            next.push({ index: next.length, status: "pending" });
          }
          if (event.type === "batch_start") next[event.batchIndex] = { index: event.batchIndex, status: "processing" };
          if (event.type === "batch_done") next[event.batchIndex] = { index: event.batchIndex, status: "done" };
          if (event.type === "batch_failed") next[event.batchIndex] = { index: event.batchIndex, status: "failed" };
          return next;
        });
      });
      setResult(res);
      setStage("results");
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI extraction failed. Please try again.");
      setStage("preview");
    }
  }

  function handleReset() {
    setStage("upload");
    setParsed(null);
    setBatches([]);
    setTotalBatches(0);
    setResult(null);
    setError(null);
    setResultsTab("imported");
  }

  const skippedRows = useMemo(
    () => result?.skipped.map((s) => ({ ...s.originalRow, __reason: s.reason })) ?? [],
    [result]
  );

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-ink">
              <Sparkles size={18} />
            </div>
            <div>
              <p className="font-display text-base font-semibold leading-tight text-ink">
                GrowEasy CSV Importer
              </p>
              <p className="text-xs text-muted">AI-mapped leads, any CSV layout</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-10 rounded-2xl border border-border bg-surface px-6 py-6">
          <PipelineTrack
            stage={stage}
            batchLabel={totalBatches ? `${batches.filter((b) => b.status === "done" || b.status === "failed").length}/${totalBatches} batches` : undefined}
          />
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Something went wrong</p>
              <p className="mt-0.5 text-danger/90">{error}</p>
            </div>
          </div>
        )}

        {stage === "upload" && (
          <section>
            <div className="mb-6">
              <h1 className="font-display text-2xl font-semibold text-ink">Upload a lead CSV</h1>
              <p className="mt-1 text-sm text-muted">
                Any column layout works — Facebook Lead Ads, Google Ads, Excel sheets, real-estate CRM exports, or a manually made spreadsheet.
              </p>
            </div>
            <UploadZone onFile={handleFile} />
          </section>
        )}

        {stage === "preview" && parsed && (
          <section>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-ink">Preview</h1>
                <p className="mt-1 text-sm text-muted">
                  <span className="font-mono">{parsed.fileName}</span> · {parsed.rowCount} rows · {parsed.headers.length} columns · nothing sent to AI yet
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleReset}
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
                >
                  <RotateCcw size={15} /> Start over
                </button>
                <button
                  onClick={handleConfirm}
                  className="flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
                >
                  <Sparkles size={15} /> Confirm &amp; Map with AI
                </button>
              </div>
            </div>
            <DataTable columns={previewColumns} rows={parsed.rows} />
          </section>
        )}

        {stage === "processing" && (
          <section>
            <div className="mb-6">
              <h1 className="font-display text-2xl font-semibold text-ink">Mapping to CRM format</h1>
              <p className="mt-1 text-sm text-muted">Sit tight — batches are processed a few at a time and retried automatically if one fails.</p>
            </div>
            <ProgressPanel batches={batches} totalBatches={totalBatches} />
          </section>
        )}

        {stage === "results" && result && parsed && (
          <section>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-semibold text-ink">Import complete</h1>
                <p className="mt-1 text-sm text-muted">
                  <span className="font-mono">{parsed.fileName}</span> mapped into GrowEasy CRM format
                </p>
              </div>
              <button
                onClick={handleReset}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
              >
                <UploadCloud size={15} /> Import another file
              </button>
            </div>

            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Total rows" value={parsed.rowCount} />
              <StatCard label="Imported" value={result.totalImported} tone="success" />
              <StatCard label="Skipped" value={result.totalSkipped} tone="danger" />
              <StatCard label="Batches failed" value={result.batchesFailed} tone={result.batchesFailed ? "danger" : "default"} />
            </div>

            <div className="mb-4 flex items-center justify-between">
              <div className="inline-flex rounded-lg border border-border bg-surface p-1">
                <button
                  onClick={() => setResultsTab("imported")}
                  className={[
                    "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                    resultsTab === "imported" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  Imported ({result.totalImported})
                </button>
                <button
                  onClick={() => setResultsTab("skipped")}
                  className={[
                    "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                    resultsTab === "skipped" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  Skipped ({result.totalSkipped})
                </button>
              </div>

              <button
                onClick={() =>
                  resultsTab === "imported"
                    ? downloadCrmRecordsAsCsv(result.imported)
                    : downloadSkippedAsCsv(result.skipped)
                }
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
              >
                <Download size={15} /> Export CSV
              </button>
            </div>

            {resultsTab === "imported" ? (
              <DataTable
                columns={crmColumns}
                rows={result.imported as unknown as Record<string, string>[]}
                emptyLabel="No records were successfully mapped."
              />
            ) : (
              <DataTable
                columns={skippedColumns}
                rows={skippedRows}
                emptyLabel="Nothing was skipped — every row had an email or phone number."
              />
            )}
          </section>
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-center text-xs text-muted">
        Built for the GrowEasy Software Developer assignment · AI-powered CSV → CRM mapping
      </footer>
    </div>
  );
}
