"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, FileWarning } from "lucide-react";
import { isCsvFile } from "@/lib/csvParser";

export default function UploadZone({
  onFile,
}: {
  onFile: (file: File) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(
    (accepted: File[], rejected: unknown[]) => {
      setError(null);
      if (rejected.length > 0 && accepted.length === 0) {
        setError("That file doesn't look like a CSV. Please choose a .csv file.");
        return;
      }
      const file = accepted[0];
      if (!file) return;
      if (!isCsvFile(file)) {
        setError("That file doesn't look like a CSV. Please choose a .csv file.");
        return;
      }
      onFile(file);
    },
    [onFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: { "text/csv": [".csv"], "application/vnd.ms-excel": [".csv"] },
  });

  return (
    <div className="w-full">
      <div
        {...getRootProps()}
        className={[
          "group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-16 text-center transition-colors duration-200",
          isDragActive
            ? "border-accent bg-accent/5"
            : "border-border bg-surface hover:border-accent/60 hover:bg-surface-2",
        ].join(" ")}
      >
        <input {...getInputProps()} aria-label="Upload CSV file" />
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-accent transition-transform duration-200 group-hover:scale-105">
          <UploadCloud size={26} />
        </div>
        <p className="font-display text-lg font-semibold text-ink">
          {isDragActive ? "Drop the CSV here" : "Drag & drop your lead CSV"}
        </p>
        <p className="mt-1 text-sm text-muted">
          or click to browse — Facebook, Google Ads, Excel, or any export works
        </p>
        <p className="mt-4 font-mono text-xs text-muted">.csv only</p>
      </div>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger-bg px-3 py-2 text-sm text-danger">
          <FileWarning size={16} />
          {error}
        </div>
      )}
    </div>
  );
}
