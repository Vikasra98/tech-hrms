import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Upload,
  Download,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
  FileText,
} from "lucide-react";
import { toast } from "sonner";

export interface ImportColumn {
  key: string;
  label: string;
  required?: boolean;
  description?: string;
  defaultValue?: string;
}

export interface BulkImportDialogProps {
  isOpen?: boolean;
  open?: boolean;
  onClose?: () => void;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  templateFileName?: string;
  columns: ImportColumn[];
  sampleRows?: Record<string, string>[];
  onImport: (validRows: Record<string, any>[]) => Promise<{ count: number; error?: string } | void | any>;
}

/** Parses standard CSV string to array of objects */
export function parseCSV(csvText: string): Record<string, string>[] {
  const cleanText = csvText.replace(/^\uFEFF/, "");
  const lines = cleanText
    .split(/\r\n|\n|\r/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  // Parse header
  const headers = parseCSVLine(lines[0]).map((h) =>
    h.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/\s+/g, "_")
  );

  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length === 0 || (values.length === 1 && !values[0])) continue;

    const rowObj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      let val = (values[idx] ?? "").trim();
      // Remove enclosing quotes
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1).trim();
      }
      // Remove leading apostrophe or backtick often used in Excel for text formatting
      if (val.startsWith("'") || val.startsWith("`")) {
        val = val.slice(1).trim();
      }
      rowObj[header] = val;
    });
    rows.push(rowObj);
  }

  return rows;
}

function parseCSVLine(text: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(cur);
      cur = "";
    } else {
      cur += char;
    }
  }
  result.push(cur);
  return result;
}

export function BulkImportDialog({
  isOpen,
  open,
  onClose,
  onOpenChange,
  title,
  description,
  templateFileName,
  columns,
  sampleRows = [],
  onImport,
}: BulkImportDialogProps) {
  const dialogOpen = isOpen ?? open ?? false;
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [validationErrors, setValidationErrors] = useState<Array<{ row: number; error: string }>>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setFile(null);
    setParsedRows([]);
    setValidationErrors([]);
    setProgress(0);
    setIsProcessing(false);
  };

  const handleClose = () => {
    if (isProcessing) return;
    resetState();
    if (onClose) onClose();
    if (onOpenChange) onOpenChange(false);
  };

  // Download Sample Template CSV
  const handleDownloadTemplate = () => {
    const headers = columns.map((c) => c.key);
    const headerLine = headers.join(",");

    const rowsLines =
      sampleRows.length > 0
        ? sampleRows.map((row) =>
            headers
              .map((h) => {
                const val = row[h] ?? "";
                return val.includes(",") || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;
              })
              .join(",")
          )
        : [
            headers
              .map((h) => {
                const col = columns.find((c) => c.key === h);
                return col?.defaultValue ?? `Sample_${h}`;
              })
              .join(","),
          ];

    const csvContent = "data:text/csv;charset=utf-8," + [headerLine, ...rowsLines].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    const fileName = templateFileName || `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_template.csv`;
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Downloaded ${fileName}`);
  };

  const validateAndSetRows = (parsed: Record<string, string>[]) => {
    // Validate required columns
    const errors: Array<{ row: number; error: string }> = [];
    const requiredCols = columns.filter((c) => c.required);

    parsed.forEach((row, idx) => {
      for (const req of requiredCols) {
        // Look up key or common aliases
        let val = row[req.key];
        if (req.key === "present_days" && (!val || val.trim() === "")) {
          val = row.present || row.no_of_present_days || row.total_present || row.absent_days || row.absent;
        }
        if (req.key === "employee_code" && (!val || val.trim() === "")) {
          val = row.code || row.emp_code || row.employee_id || row.employee || row.employee_name;
        }

        if (!val || String(val).trim() === "") {
          errors.push({
            row: idx + 2, // 1-based, skipping header
            error: `Missing required field: ${req.label} (${req.key})`,
          });
          break;
        }
      }
    });

    setParsedRows(parsed);
    setValidationErrors(errors);

    if (errors.length > 0) {
      toast.warning(
        `Parsed ${parsed.length} rows with ${errors.length} validation issues. Review before importing.`
      );
    } else {
      toast.success(`Successfully parsed ${parsed.length} valid rows.`);
    }
  };

  // Handle file select (supports .xlsx, .xls, .csv, .txt)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const isExcel = /\.(xlsx|xls)$/i.test(selected.name);
    const isCsv = /\.(csv|txt)$/i.test(selected.name);

    if (!isExcel && !isCsv) {
      toast.error("Please upload a valid Excel (.xlsx, .xls) or CSV (.csv) file.");
      return;
    }

    setFile(selected);

    if (isExcel) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const buffer = event.target?.result as ArrayBuffer;
          const workbook = XLSX.read(buffer, { type: "array" });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: "" });

          if (!jsonData || jsonData.length === 0) {
            toast.error("Excel sheet is empty or formatted incorrectly.");
            setParsedRows([]);
            return;
          }

          const parsed: Record<string, string>[] = jsonData.map((row) => {
            const normalized: Record<string, string> = {};
            Object.entries(row).forEach(([key, value]) => {
              const cleanKey = key
                .replace(/^\uFEFF/, "")
                .trim()
                .toLowerCase()
                .replace(/\s+/g, "_");
              let strVal = String(value ?? "").trim();
              if (strVal.startsWith("'") || strVal.startsWith("`")) {
                strVal = strVal.slice(1).trim();
              }
              normalized[cleanKey] = strVal;
            });
            return normalized;
          });

          validateAndSetRows(parsed);
        } catch (err: any) {
          toast.error(err.message || "Failed to parse Excel file.");
          setParsedRows([]);
        }
      };
      reader.readAsArrayBuffer(selected);
    } else {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const text = event.target?.result as string;
          const parsed = parseCSV(text);

          if (parsed.length === 0) {
            toast.error("CSV file is empty or formatted incorrectly.");
            setParsedRows([]);
            return;
          }

          validateAndSetRows(parsed);
        } catch (err: any) {
          toast.error(err.message || "Failed to parse CSV file.");
          setParsedRows([]);
        }
      };
      reader.readAsText(selected);
    }
  };

  const handleStartImport = async () => {
    if (parsedRows.length === 0) {
      toast.error("No data rows found to import.");
      return;
    }

    // Filter out rows with critical validation errors
    const errorRows = new Set(validationErrors.map((e) => e.row));
    const validRows = parsedRows.filter((_, idx) => !errorRows.has(idx + 2));

    if (validRows.length === 0) {
      toast.error("All rows have validation errors. Please check the file and try again.");
      return;
    }

    setIsProcessing(true);
    setProgress(20);

    try {
      setProgress(50);
      const res = await onImport(validRows);
      setProgress(100);

      const savedCount = res?.count !== undefined ? res.count : validRows.length;
      toast.success(
        `Bulk import complete! Successfully saved ${savedCount} records.${
          errorRows.size > 0 ? ` (${errorRows.size} skipped due to errors)` : ""
        }`
      );
      handleClose();
    } catch (err: any) {
      toast.error(err.message || "Bulk import failed. Please review the file data.");
    } finally {
      setIsProcessing(false);
    }
  };

  const validRowCount = parsedRows.length - validationErrors.length;

  return (
    <Dialog open={dialogOpen} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-6">
        <DialogHeader className="pb-3 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900">{title}</DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  {description || "Upload a CSV file to import multiple records at once."}
                </DialogDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
              className="text-xs gap-1.5 h-8 font-medium text-slate-700 hover:text-blue-600 border-slate-200"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              Download Template
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4 flex-1 overflow-y-auto pr-1">
          {/* File Upload Area */}
          {!file ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 p-8 text-center hover:border-blue-500 hover:bg-blue-50/20 transition-all cursor-pointer group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                className="hidden"
                onChange={handleFileChange}
              />
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 group-hover:scale-110 group-hover:bg-blue-100 group-hover:text-blue-600 transition-all mb-3">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Click to browse or drop your Excel or CSV file here
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Supports Excel (.xlsx, .xls) and CSV (.csv) files matching the template columns.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 justify-center max-w-lg">
                {columns.map((col) => (
                  <span
                    key={col.key}
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono ${
                      col.required
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {col.key}
                    {col.required && "*"}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Selected File Card */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{file.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {(file.size / 1024).toFixed(1)} KB • {parsedRows.length} total rows detected
                    </p>
                  </div>
                </div>
                {!isProcessing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={resetState}
                    className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {/* Validation Summary Pills */}
              <div className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200/80 px-3 py-1 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Valid Rows: {validRowCount}</span>
                </div>
                {validationErrors.length > 0 && (
                  <div className="flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-200/80 px-3 py-1 font-medium text-rose-700">
                    <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                    <span>Errors: {validationErrors.length}</span>
                  </div>
                )}
              </div>

              {/* Progress Bar */}
              {isProcessing && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs text-slate-600 font-medium">
                    <span>Importing records into database...</span>
                    <span>{progress}%</span>
                  </div>
                  <Progress value={progress} className="h-2 bg-slate-100" />
                </div>
              )}

              {/* Preview Table */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="py-2 px-3 w-12 text-center">Row</th>
                        {columns.slice(0, 5).map((col) => (
                          <th key={col.key} className="py-2 px-3">
                            {col.label}
                          </th>
                        ))}
                        <th className="py-2 px-3 w-28 text-center">Validation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRows.slice(0, 15).map((row, idx) => {
                        const rowNum = idx + 2;
                        const error = validationErrors.find((e) => e.row === rowNum);

                        return (
                          <tr
                            key={idx}
                            className={`hover:bg-slate-50/70 transition-colors ${
                              error ? "bg-rose-50/30" : ""
                            }`}
                          >
                            <td className="py-2 px-3 text-center text-slate-400 font-mono">
                              {rowNum}
                            </td>
                            {columns.slice(0, 5).map((col) => (
                              <td
                                key={col.key}
                                className="py-2 px-3 text-slate-800 truncate max-w-[140px]"
                              >
                                {row[col.key] || (
                                  <span className="text-slate-300 italic font-mono">-</span>
                                )}
                              </td>
                            ))}
                            <td className="py-2 px-3 text-center">
                              {error ? (
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600"
                                  title={error.error}
                                >
                                  <AlertCircle className="h-3 w-3" /> Error
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                  <CheckCircle2 className="h-3 w-3" /> Ready
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {parsedRows.length > 15 && (
                  <div className="bg-slate-50 border-t border-slate-100 px-3 py-1.5 text-center text-[11px] text-slate-500">
                    Showing first 15 of {parsedRows.length} total rows.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClose}
            disabled={isProcessing}
            className="text-xs"
          >
            Cancel
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleStartImport}
            disabled={isProcessing || parsedRows.length === 0 || validRowCount === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Importing...</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" />
                <span>Import {validRowCount} Valid Records</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
