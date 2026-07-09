import Papa from "papaparse";

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
  fileName: string;
  rowCount: number;
}

/**
 * Parses a CSV file entirely in the browser. No AI or network call happens
 * here — this is purely for the preview step. Column names are never
 * assumed; whatever headers the file has are kept as-is and only get
 * mapped once the user confirms and the backend takes over.
 */
export function parseCsvFile(file: File): Promise<ParsedCsv> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (results) => {
        const headers = results.meta.fields ?? [];
        const rows = results.data.filter((row) =>
          Object.values(row).some((v) => (v ?? "").toString().trim() !== "")
        );
        if (headers.length === 0) {
          reject(new Error("No columns were detected. Is this a valid CSV file?"));
          return;
        }
        resolve({
          headers,
          rows,
          fileName: file.name,
          rowCount: rows.length,
        });
      },
      error: (err) => reject(err),
    });
  });
}

export function isCsvFile(file: File): boolean {
  return (
    file.type === "text/csv" ||
    file.type === "application/vnd.ms-excel" ||
    file.name.toLowerCase().endsWith(".csv")
  );
}
