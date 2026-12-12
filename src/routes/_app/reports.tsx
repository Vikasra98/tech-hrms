import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Download,
  Building2,
  Calendar,
  Users,
  DollarSign,
  FileSpreadsheet,
  CheckCircle2,
  TrendingUp,
  Briefcase,
  Upload,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { LoadingState } from "@/components/shared/LoadingState";
import { BulkImportDialog, type ImportColumn } from "@/components/shared/BulkImportDialog";
import { INR } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { pnlApi, clientsApi, reportsApi } from "@/lib/api-client";
import {
  getMonthlyPnL,
  generateMonthlyPnLCSV,
  getClients,
  saveMonthlyPnLRecord,
  computeProfitLoss,
} from "@/lib/client-project-pnl-store";

export const Route = createFileRoute("/_app/reports")({
  component: ReportsPage,
});

function ReportsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedVendor, setSelectedVendor] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [isBulkImportPnLOpen, setIsBulkImportPnLOpen] = useState(false);

  const pnlColumns: ImportColumn[] = [
    { key: "client_name", label: "Client Name", required: true, defaultValue: "Uttar Pradesh Awash Evam Vikash Parishad" },
    { key: "bill_no", label: "Bill No.", required: true, defaultValue: "TRS/2026/03-101" },
    { key: "month", label: "Billing Month", required: true, defaultValue: "March 2026" },
    { key: "bill_date", label: "Bill Date (YYYY-MM-DD)", defaultValue: "2026-03-31" },
    { key: "billing_period", label: "Billing Period", defaultValue: "01-03-2026 to 31-03-2026" },
    { key: "bill_amount", label: "Bill Amount (₹)", required: true, defaultValue: "450000" },
    { key: "gstin", label: "GSTIN", defaultValue: "09AAACU9876F1Z3" },
    { key: "state", label: "State", defaultValue: "Uttar Pradesh" },
    { key: "office_address", label: "Office Address", defaultValue: "Commercial Complex, Shivaji Chowk Rajendra Nagar" },
    { key: "salary", label: "Salary Distributed (₹)", defaultValue: "285000" },
    { key: "epf", label: "EPF (₹)", defaultValue: "34200" },
    { key: "esic", label: "ESIC (₹)", defaultValue: "9120" },
    { key: "pt", label: "Professional Tax (₹)", defaultValue: "2400" },
    { key: "lef", label: "Labour Welfare Fund (₹)", defaultValue: "1500" },
    { key: "site_maintainance", label: "Site Maintenance (₹)", defaultValue: "10000" },
    { key: "other_expen", label: "Other Expenses (₹)", defaultValue: "4500" },
  ];

  const handleBulkImportPnL = async (validRows: Record<string, any>[]) => {
    try {
      await pnlApi.bulkCreate(validRows);
    } catch (e) {
      console.warn("Backend API pnl.bulkCreate failed, updating local store", e);
    }

    const clientsList = getClients();
    validRows.forEach((r, idx) => {
      const client = clientsList.find((c) => c.name.toLowerCase() === (r.client_name || "").toLowerCase()) || clientsList[0];
      const computed = computeProfitLoss({
        s_no: idx + 1,
        bill_no: r.bill_no,
        month: r.month,
        bill_date: r.bill_date || new Date().toISOString().split("T")[0],
        billing_period: r.billing_period || "Full Month",
        bill_amount: Number(r.bill_amount) || 0,
        salary: Number(r.salary) || 0,
        epf: Number(r.epf) || 0,
        esic: Number(r.esic) || 0,
        pt: Number(r.pt) || 0,
        lef: Number(r.lef) || 0,
        site_maintenance: Number(r.site_maintainance || r.site_maintenance) || 0,
        other_expenses: Number(r.other_expen || r.other_expenses) || 0,
      }, client);
      saveMonthlyPnLRecord(computed);
    });

    queryClient.invalidateQueries({ queryKey: ["reports-monthly-pnl"] });
    return { count: validRows.length };
  };

  // Query vendors / clients
  const { data: vendors = [] } = useQuery({
    queryKey: ["reports-vendors"],
    queryFn: async () => {
      try {
        const res = await clientsApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) return res.data;
      } catch {
        // ignore
      }
      return getClients().map((c) => ({ id: c.id, name: c.name, code: c.code }));
    },
  });

  // Query Employee headcount
  const { data: employees = [], isLoading: empLoading } = useQuery({
    queryKey: ["reports-employees", selectedVendor],
    queryFn: async () => {
      try {
        const res = await reportsApi.get({ type: "headcount", vendor_id: selectedVendor });
        if (res?.success && Array.isArray(res.data)) return res.data;
      } catch {
        // ignore
      }
      return [];
    },
  });

  // Query Payroll records
  const { data: payrollItems = [], isLoading: payLoading } = useQuery({
    queryKey: ["reports-payroll-items", selectedVendor],
    queryFn: async () => {
      try {
        const res = await reportsApi.get({ type: "payroll", vendor_id: selectedVendor });
        if (res?.success && Array.isArray(res.data)) return res.data;
      } catch {
        // ignore
      }
      return [];
    },
  });

  // Query Attendance
  const { data: attendance = [], isLoading: attLoading } = useQuery({
    queryKey: ["reports-attendance", selectedVendor],
    queryFn: async () => {
      try {
        const res = await reportsApi.get({ type: "attendance", vendor_id: selectedVendor });
        if (res?.success && Array.isArray(res.data)) return res.data;
      } catch {
        // ignore
      }
      return [];
    },
  });

  // Query Monthly Profit & Loss records (Axios backend + Local store fallback)
  const { data: pnlRecords = [], isLoading: pnlLoading } = useQuery({
    queryKey: ["reports-pnl", selectedVendor, selectedMonth],
    queryFn: async () => {
      try {
        const params: any = {};
        if (selectedVendor !== "all") params.client_id = selectedVendor;
        if (selectedMonth !== "all") params.month = selectedMonth;
        const res = await pnlApi.getAll(params);
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data.map((r: any) => ({
            id: r.id,
            bill_no: r.bill_no,
            client_id: r.client_id || "",
            client_name: r.client_name,
            project_id: r.project_id || "",
            project_name: r.project?.name || "",
            gstin: r.gstin || "",
            office_address: r.office_address || "",
            state: r.state || "",
            district: r.client?.district || "",
            month: r.month,
            bill_date: r.bill_date,
            billing_period: r.billing_period || "",
            bill_amount: Number(r.bill_amount) || 0,
            igst: Number(r.igst) || 0,
            cgst: Number(r.cgst) || 0,
            sgst: Number(r.sgst) || 0,
            total_bill: Number(r.total) || 0,
            tds: Number(r.tds) || 0,
            deductions: Number(r.ded) || 0,
            net_receivable: Number(r.net_receivable) || 0,
            salary: Number(r.salary) || 0,
            epf: Number(r.epf) || 0,
            esic: Number(r.esic) || 0,
            pt: Number(r.pt) || 0,
            lef: Number(r.lef) || 0,
            site_maintenance: Number(r.site_maintainance) || 0,
            other_expenses: Number(r.other_expen) || 0,
            total_expenditure:
              Number(r.salary || 0) +
              Number(r.epf || 0) +
              Number(r.esic || 0) +
              Number(r.pt || 0) +
              Number(r.lef || 0) +
              Number(r.site_maintainance || 0) +
              Number(r.other_expen || 0),
            profit_after_all_expenses: Number(r.profit_after_all_expen) || 0,
            profit_margin_pct:
              Number(r.bill_amount) > 0
                ? Math.round((Number(r.profit_after_all_expen) / Number(r.bill_amount)) * 1000) / 10
                : 0,
            remarks: "",
            created_at: r.created_at || new Date().toISOString(),
          }));
        }
      } catch {
        // Fallback
      }

      return getMonthlyPnL({
        clientId: selectedVendor,
        month: selectedMonth,
      });
    },
  });

  // Export to CSV Helper
  const exportToCSV = (filename: string, rows: Record<string, any>[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No data to export");
      return;
    }
    const headers = Object.keys(rows[0]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [
        headers.join(","),
        ...rows.map((row) =>
          headers
            .map((header) => {
              const val = row[header];
              return typeof val === "string" ? `"${val.replace(/"/g, '""')}"` : val;
            })
            .join(",")
        ),
      ].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`${filename}.csv downloaded`);
  };

  const handleExportPnLExcel = () => {
    exportToExcel(
      "Monthly_Profit_Loss_Statement",
      pnlRecords.map((r: any, idx: number) => ({
        "S No.": idx + 1,
        "Client Name": r.client_name,
        Project: r.project_name || "General Account",
        GSTIN: r.gstin || "",
        District: r.district || "",
        State: r.state || "",
        "Bill No.": r.bill_no,
        Month: r.month,
        "Bill Date": r.bill_date,
        "Billing Period": r.billing_period || "",
        "Bill Amount": r.bill_amount,
        IGST: r.igst,
        CGST: r.cgst,
        SGST: r.sgst,
        "Total Bill": r.total_bill,
        TDS: r.tds,
        Deductions: r.deductions,
        "Net Receivable": r.net_receivable,
        Salary: r.salary,
        EPF: r.epf,
        ESIC: r.esic,
        PT: r.pt,
        LEF: r.lef,
        "Site Maintenance": r.site_maintenance,
        "Other Expenses": r.other_expenses,
        "Profit After All Expenses": r.profit_after_all_expenses,
      })),
      "Profit & Loss"
    );
  };

  const handleExportPnLCSV = () => {
    const csvContent = generateMonthlyPnLCSV(pnlRecords);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Monthly_Profit_Loss_Statement_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Monthly Profit & Loss statement exported to CSV");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Comprehensive workforce data, salary registers, attendance rosters, and monthly profit & loss statements."
      />

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">Client / Vendor:</span>
          <select
            value={selectedVendor}
            onChange={(e) => setSelectedVendor(e.target.value)}
            className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
          >
            <option value="all">All Clients / Vendors</option>
            {vendors.map((v: any) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">Billing Month:</span>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
          >
            <option value="all">All Months</option>
            <option value="2026-03">March 2026</option>
            <option value="2026-02">February 2026</option>
            <option value="2026-01">January 2026</option>
          </select>
        </div>
      </div>

      <Tabs defaultValue="pnl" className="w-full">
        <TabsList className="grid grid-cols-4 max-w-2xl">
          <TabsTrigger value="pnl" className="gap-1.5 text-xs">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-600" /> Profit & Loss Statement
          </TabsTrigger>
          <TabsTrigger value="headcount" className="text-xs">Headcount</TabsTrigger>
          <TabsTrigger value="payroll" className="text-xs">Salary Register</TabsTrigger>
          <TabsTrigger value="attendance" className="text-xs">Attendance</TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: MONTHLY PROFIT & LOSS STATEMENT ───────────────────────── */}
        <TabsContent value="pnl" className="space-y-4 pt-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-muted-foreground">
              Total Invoices / Records: <strong>{pnlRecords.length}</strong>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setIsBulkImportPnLOpen(true)} className="gap-1.5 h-8 text-xs">
                <Upload className="h-3.5 w-3.5 text-blue-600" /> Bulk Import P&L
              </Button>
              <ExportExcelButton onClick={handleExportPnLExcel} />
              <Button size="sm" variant="outline" onClick={handleExportPnLCSV} className="gap-1.5 h-8 text-xs">
                <Download className="h-3.5 w-3.5 text-slate-600" /> CSV
              </Button>
            </div>
          </div>

          {pnlLoading ? (
            <LoadingState message="Generating monthly profit and loss ledger..." />
          ) : pnlRecords.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No profit & loss records match the selected filters.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-x-auto">
              <Table className="min-w-[1100px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 text-[11px]">
                    <TableHead className="w-10 text-center font-bold">S No.</TableHead>
                    <TableHead className="font-bold">Client Name & Bill No.</TableHead>
                    <TableHead className="font-bold">District & State</TableHead>
                    <TableHead className="font-bold text-right">Bill Amount</TableHead>
                    <TableHead className="font-bold text-right">Taxes (GST)</TableHead>
                    <TableHead className="font-bold text-right">Total Bill</TableHead>
                    <TableHead className="font-bold text-right">TDS</TableHead>
                    <TableHead className="font-bold text-right text-blue-700">Net Receivable</TableHead>
                    <TableHead className="font-bold text-right text-rose-700">Salary Dist.</TableHead>
                    <TableHead className="font-bold text-right">EPF + ESIC</TableHead>
                    <TableHead className="font-bold text-right">Site & Misc</TableHead>
                    <TableHead className="font-bold text-right text-emerald-800 bg-emerald-50/60">
                      Profit After All Expen.
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs">
                  {pnlRecords.map((r, idx) => (
                    <TableRow key={r.id} className="hover:bg-slate-50/60">
                      <TableCell className="text-center font-mono text-slate-400">{idx + 1}</TableCell>
                      <TableCell>
                        <p className="font-semibold text-slate-800">{r.client_name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{r.bill_no}</p>
                        {r.project_name && (
                          <p className="text-[10px] text-indigo-600 font-medium">{r.project_name}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-700">{r.district || "—"}</p>
                        <p className="text-[11px] text-slate-500">{r.state || "—"}</p>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {INR.format(r.bill_amount)}
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-slate-600">
                        {INR.format(r.cgst + r.sgst + r.igst)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-slate-900">
                        {INR.format(r.total_bill)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600">
                        -{INR.format(r.tds)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-blue-700 bg-blue-50/30">
                        {INR.format(r.net_receivable)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-rose-700">
                        {INR.format(r.salary)}
                      </TableCell>
                      <TableCell className="text-right text-[11px]">
                        {INR.format(r.epf + r.esic)}
                      </TableCell>
                      <TableCell className="text-right text-[11px]">
                        {INR.format(r.site_maintenance + r.other_expenses)}
                      </TableCell>
                      <TableCell className="text-right font-extrabold text-emerald-800 bg-emerald-50/70">
                        {INR.format(r.profit_after_all_expenses)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: Headcount */}
        <TabsContent value="headcount" className="space-y-4 pt-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-muted-foreground">
              Total Personnel: <strong>{employees.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <ExportExcelButton
                onClick={() =>
                  exportToExcel(
                    "Workforce_Headcount_Report",
                    employees.map((e: any, idx: number) => ({
                      "S No.": idx + 1,
                      "Employee Code": e.employee_code || "",
                      "Full Name": e.full_name || "",
                      Vendor: e.vendors?.name || e.client?.name || "N/A",
                      Department: e.department || "",
                      Designation: e.designation || "",
                      Type: e.employment_type || "",
                      "Joining Date": e.date_of_joining || "",
                      Status: e.status || "",
                    })),
                    "Headcount"
                  )
                }
              />
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() =>
                  exportToCSV(
                    "Workforce_Headcount_Report",
                    employees.map((e: any) => ({
                      EmployeeCode: e.employee_code,
                      FullName: e.full_name,
                      Vendor: e.vendors?.name || "N/A",
                      Department: e.department,
                      Designation: e.designation,
                      Type: e.employment_type,
                      JoiningDate: e.date_of_joining,
                      Status: e.status,
                    }))
                  )
                }
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>

          {empLoading ? (
            <LoadingState message="Compiling headcount report..." />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75 text-xs">
                    <TableHead>Code</TableHead>
                    <TableHead>Full Name</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map((emp: any) => (
                    <TableRow key={emp.id} className="text-xs">
                      <TableCell className="font-mono">{emp.employee_code}</TableCell>
                      <TableCell className="font-semibold text-slate-800">{emp.full_name}</TableCell>
                      <TableCell>{emp.vendors?.name || "—"}</TableCell>
                      <TableCell>{emp.department || "—"}</TableCell>
                      <TableCell>{emp.designation || "—"}</TableCell>
                      <TableCell className="capitalize">{emp.employment_type}</TableCell>
                      <TableCell className="capitalize font-medium">{emp.status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: Salary Register */}
        <TabsContent value="payroll" className="space-y-4 pt-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-muted-foreground">
              Total Disbursement Records: <strong>{payrollItems.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <ExportExcelButton
                onClick={() =>
                  exportToExcel(
                    "Salary_Register_Report",
                    payrollItems.map((p: any, idx: number) => ({
                      "S No.": idx + 1,
                      "Employee Code": p.employees?.employee_code || p.employee?.employee_code || "",
                      "Full Name": p.employees?.full_name || p.employee?.full_name || "",
                      Vendor: p.payrolls?.vendors?.name || "",
                      Month: p.payrolls?.payroll_month || p.payroll?.payroll_month || "",
                      "Working Days": p.working_days || 0,
                      "Paid Days": p.paid_days || 0,
                      "Monthly Gross": Number(p.monthly_gross) || 0,
                      "Prorated Gross": Number(p.prorated_gross) || 0,
                      PF: Number(p.pf) || 0,
                      ESIC: Number(p.esic) || 0,
                      TDS: Number(p.tds) || 0,
                      "Total Deductions": Number(p.total_deductions) || 0,
                      "Net Salary": Number(p.net_salary) || 0,
                      Status: p.payment_status || "",
                      Reference: p.payment_reference || "",
                    })),
                    "Salary Register"
                  )
                }
              />
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() =>
                  exportToCSV(
                    "Salary_Register_Report",
                    payrollItems.map((p: any) => ({
                      EmployeeCode: p.employees?.employee_code,
                      FullName: p.employees?.full_name,
                      Vendor: p.payrolls?.vendors?.name,
                      Month: p.payrolls?.payroll_month,
                      WorkingDays: p.working_days,
                      PaidDays: p.paid_days,
                      MonthlyGross: p.monthly_gross,
                      ProratedGross: p.prorated_gross,
                      PF: p.pf,
                      ESIC: p.esic,
                      TDS: p.tds,
                      TotalDeductions: p.total_deductions,
                      NetSalary: p.net_salary,
                      Status: p.payment_status,
                      Reference: p.payment_reference,
                    }))
                  )
                }
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>

          {payLoading ? (
            <LoadingState message="Compiling salary register..." />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75 text-xs">
                    <TableHead>Employee</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Month</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Deductions</TableHead>
                    <TableHead className="text-right">Net Salary</TableHead>
                    <TableHead>Payment Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payrollItems.map((p: any) => (
                    <TableRow key={p.id} className="text-xs">
                      <TableCell>
                        <p className="font-semibold text-slate-800">{p.employees?.full_name}</p>
                        <p className="font-mono text-[10px] text-slate-500">{p.employees?.employee_code}</p>
                      </TableCell>
                      <TableCell>{p.payrolls?.vendors?.name || "Direct"}</TableCell>
                      <TableCell className="font-mono">{p.payrolls?.payroll_month}</TableCell>
                      <TableCell className="text-right font-mono">{INR.format(p.monthly_gross)}</TableCell>
                      <TableCell className="text-right font-mono text-rose-600">
                        - {INR.format(p.total_deductions)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-emerald-700">
                        {INR.format(p.net_salary)}
                      </TableCell>
                      <TableCell className="capitalize font-medium">{p.payment_status}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* TAB 4: Attendance Log */}
        <TabsContent value="attendance" className="space-y-4 pt-2">
          <div className="flex justify-between items-center">
            <span className="text-xs text-muted-foreground">Recent Attendance Entries</span>
            <div className="flex items-center gap-2">
              <ExportExcelButton
                onClick={() =>
                  exportToExcel(
                    "Attendance_Log_Report",
                    attendance.map((a: any, idx: number) => ({
                      "S No.": idx + 1,
                      "Employee Code": a.employees?.employee_code || a.employee?.employee_code || "",
                      "Full Name": a.employees?.full_name || a.employee?.full_name || "",
                      Vendor: a.vendors?.name || "",
                      "Work Date": a.work_date || "",
                      Status: a.status || "",
                      "Check In": a.check_in || "",
                      "Check Out": a.check_out || "",
                      "Working Hours": a.working_hours || "",
                    })),
                    "Attendance"
                  )
                }
              />
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() =>
                  exportToCSV(
                    "Attendance_Log_Report",
                    attendance.map((a: any) => ({
                      EmployeeCode: a.employees?.employee_code,
                      FullName: a.employees?.full_name,
                      Vendor: a.vendors?.name,
                      WorkDate: a.work_date,
                      Status: a.status,
                      CheckIn: a.check_in,
                      CheckOut: a.check_out,
                      WorkingHours: a.working_hours,
                    }))
                  )
                }
              >
                <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
              </Button>
            </div>
          </div>

          {attLoading ? (
            <LoadingState message="Compiling attendance log..." />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75 text-xs">
                    <TableHead>Employee</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Timings</TableHead>
                    <TableHead>Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {attendance.map((a: any) => (
                    <TableRow key={a.id} className="text-xs">
                      <TableCell>
                        <p className="font-semibold text-slate-800">{a.employees?.full_name}</p>
                        <p className="font-mono text-[10px] text-slate-500">{a.employees?.employee_code}</p>
                      </TableCell>
                      <TableCell>{a.vendors?.name || "—"}</TableCell>
                      <TableCell className="font-mono">{a.work_date}</TableCell>
                      <TableCell className="capitalize font-medium">{a.status}</TableCell>
                      <TableCell className="font-mono">
                        {a.check_in ? `${a.check_in.slice(0, 5)} - ${a.check_out?.slice(0, 5) || "—"}` : "—"}
                      </TableCell>
                      <TableCell>{a.working_hours ? `${a.working_hours} hrs` : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Bulk Import Monthly P&L Dialog */}
      <BulkImportDialog
        open={isBulkImportPnLOpen}
        onOpenChange={setIsBulkImportPnLOpen}
        title="Bulk Import Monthly Profit & Loss Ledger"
        description="Upload CSV with monthly billing, GST tax breakdowns, salaries, and operating expenses."
        columns={pnlColumns}
        onImport={handleBulkImportPnL}
      />
    </div>
  );
}
