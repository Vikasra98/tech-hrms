import { describe, expect, it, vi, beforeEach } from "vitest";
import * as XLSX from "xlsx";
import { exportToExcel, exportMultiSheetExcel } from "@/lib/excel-export";

vi.mock("xlsx", async () => {
  const actual = await vi.importActual<typeof import("xlsx")>("xlsx");
  return {
    ...actual,
    writeFile: vi.fn(),
  };
});

describe("Excel Export Utilities", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns false and does not write a file when filtered rows are empty", () => {
    const result = exportToExcel("Filtered_Report", []);
    expect(result).toBe(false);
    expect(XLSX.writeFile).not.toHaveBeenCalled();
  });

  it("writes an xlsx file with only the provided filtered rows", () => {
    const filteredRows = [
      { "Bill No.": "TRS/2024/11-001", Client: "VMART Retail Limited", Amount: 450000 },
    ];

    const result = exportToExcel("Monthly_Profit_Loss", filteredRows, "Profit & Loss");
    expect(result).toBe(true);
    expect(XLSX.writeFile).toHaveBeenCalledTimes(1);
    const [wb, filename] = (XLSX.writeFile as any).mock.calls[0];
    expect(filename).toMatch(/^Monthly_Profit_Loss_\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(wb.SheetNames).toEqual(["Profit & Loss"]);
    const exportedJson = XLSX.utils.sheet_to_json(wb.Sheets["Profit & Loss"]);
    expect(exportedJson).toEqual(filteredRows);
  });

  it("writes multi-sheet workbooks and skips empty sheets", () => {
    const result = exportMultiSheetExcel("Account_Summary_Report", [
      { name: "Account Summary", rows: [{ Metric: "Billing", Value: 1000 }] },
      { name: "Empty Sheet", rows: [] },
    ]);

    expect(result).toBe(true);
    expect(XLSX.writeFile).toHaveBeenCalledTimes(1);
    const [wb] = (XLSX.writeFile as any).mock.calls[0];
    expect(wb.SheetNames).toEqual(["Account Summary"]);
  });
});
