import Papa from "papaparse";
import { CRM_FIELDS, CrmRecord } from "@/types/crm";

export function downloadCrmRecordsAsCsv(records: CrmRecord[], fileName = "groweasy-crm-import.csv") {
  const rows = records.map((rec) =>
    Object.fromEntries(CRM_FIELDS.map((f) => [f.label, rec[f.key]]))
  );
  const csv = Papa.unparse(rows);
  triggerDownload(csv, fileName);
}

export function downloadSkippedAsCsv(
  skipped: { rowIndex: number; originalRow: Record<string, string>; reason: string }[],
  fileName = "groweasy-skipped-rows.csv"
) {
  const rows = skipped.map((s) => ({ ...s.originalRow, __skip_reason: s.reason }));
  const csv = Papa.unparse(rows);
  triggerDownload(csv, fileName);
}

function triggerDownload(csvContent: string, fileName: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
