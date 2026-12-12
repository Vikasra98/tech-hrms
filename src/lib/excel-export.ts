import * as XLSX from "xlsx";
import { format } from "date-fns";
import { toast } from "sonner";

function sanitizeSheetName(name: string): string {
  // Excel sheet names must be <= 31 chars and cannot contain \ / ? * [ ] :
  return name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Data";
}

function buildWorksheet(rows: Record<string, any>[]): XLSX.WorkSheet {
  const ws = XLSX.utils.json_to_sheet(rows);
  const headers = Object.keys(rows[0] || {});
  ws["!cols"] = headers.map((h) => {
    const maxLen = Math.max(
      h.length,
      ...rows.map((r) => String(r[h] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });
  return ws;
}

/**
 * Export an array of already-filtered row objects into a formatted .xlsx file.
 */
export function exportToExcel(
  filename: string,
  rows: Record<string, any>[],
  sheetName = "Export"
): boolean {
  if (!rows || rows.length === 0) {
    toast.error("No data available to export for the current filters");
    return false;
  }

  const wb = XLSX.utils.book_new();
  const ws = buildWorksheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetName));

  const safeFile = `${filename}_${format(new Date(), "yyyy-MM-dd")}.xlsx`;
  XLSX.writeFile(wb, safeFile);
  toast.success(`Exported ${rows.length} row${rows.length === 1 ? "" : "s"} to ${safeFile}`);
  return true;
}

/**
 * Export multiple sheets into a single .xlsx workbook.
 */
export function exportMultiSheetExcel(
  filename: string,
  sheets: Array<{ name: string; rows: Record<string, any>[] }>
): boolean {
  const nonEmpty = sheets.filter((s) => s.rows && s.rows.length > 0);
  if (nonEmpty.length === 0) {
    toast.error("No data available to export for the current filters");
    return false;
  }

  const wb = XLSX.utils.book_new();
  for (const sheet of nonEmpty) {
    const ws = buildWorksheet(sheet.rows);
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheet.name));
  }

  const safeFile = `${filename}_${format(new Date(), "yyyy-MM-dd")}.xlsx`;
  XLSX.writeFile(wb, safeFile);
  toast.success(`Exported ${nonEmpty.length} sheet(s) to ${safeFile}`);
  return true;
}
