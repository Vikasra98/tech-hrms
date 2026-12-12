import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CreditCard,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  Download,
  Plus,
  FileSpreadsheet,
  Trash2,
  Edit,
  Eye,
  ShieldCheck,
  Briefcase,
  Layers,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatCard } from "@/components/shared/StatCard";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { pnlApi, payrollApi, clientsApi, projectsApi } from "@/lib/api-client";
import { exportToExcel } from "@/lib/excel-export";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import {
  getClients,
  getProjects,
  getMonthlyPnL,
  saveMonthlyPnLRecord,
  deleteMonthlyPnLRecord,
  computeProfitLoss,
  generateMonthlyPnLCSV,
  type MonthlyProfitLoss,
  type ClientMaster,
  type ClientProject,
} from "@/lib/client-project-pnl-store";

export const Route = createFileRoute("/_app/payments")({
  component: BillingAndPaymentsPage,
});

function BillingAndPaymentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canRecord = user?.role === "accountant" || user?.role === "superadmin";

  const [activeTab, setActiveTab] = useState<"pnl" | "disbursements">("pnl");

  // Filter States for P&L
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedClient, setSelectedClient] = useState<string>("all");
  const [selectedProject, setSelectedProject] = useState<string>("all");
  const [pnlSearchTerm, setPnlSearchTerm] = useState<string>("");

  // P&L Modals
  const [isAddPnLOpen, setIsAddPnLOpen] = useState(false);
  const [viewPnLRecord, setViewPnLRecord] = useState<MonthlyProfitLoss | null>(null);
  const [editPnLRecord, setEditPnLRecord] = useState<MonthlyProfitLoss | null>(null);

  // Disbursements State
  const [disbursementSearchTerm, setDisbursementSearchTerm] = useState("");
  const [disbursementStatusFilter, setDisbursementStatusFilter] = useState("all");
  const [recordDialog, setRecordDialog] = useState<any>(null);
  const [paymentForm, setPaymentForm] = useState({
    payment_mode: "bank_transfer",
    payment_date: format(new Date(), "yyyy-MM-dd"),
    payment_reference: "",
    payment_remarks: "",
    payment_status: "paid",
  });

  // P&L Entry Form State
  const initialPnLForm = {
    bill_no: `VMART/25-26/${Math.floor(100 + Math.random() * 900)}`,
    client_id: "",
    project_id: "",
    month: "2026-03-01",
    bill_date: format(new Date(), "yyyy-MM-dd"),
    billing_period: "01/03/2026 - 31/03/2026",
    bill_amount: 104856,
    igst: 0,
    cgst: 9437,
    sgst: 9437,
    tds: 2097,
    deductions: 0,
    salary: 75000,
    epf: 9000,
    esic: 2438,
    pt: 400,
    lef: 150,
    site_maintenance: 3500,
    other_expenses: 1500,
    remarks: "",
  };
  const [pnlFormData, setPnLFormData] = useState(initialPnLForm);

  // Load clients and projects (Backend API first, local store fallback)
  const { data: clients = [] } = useQuery<ClientMaster[]>({
    queryKey: ["clients-master-list"],
    queryFn: async () => {
      try {
        const res = await clientsApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data;
        }
      } catch {
        // Fallback to local store
      }
      return getClients();
    },
  });

  const { data: projects = [] } = useQuery<ClientProject[]>({
    queryKey: ["client-projects-list"],
    queryFn: async () => {
      try {
        const res = await projectsApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data;
        }
      } catch {
        // Fallback to local store
      }
      return getProjects();
    },
  });

  // Load P&L Records (Combines Node.js Axios Backend with Local Store fallback)
  const { data: pnlRecords = [], isLoading: isPnLLoading } = useQuery({
    queryKey: ["monthly-pnl-records", selectedMonth, selectedClient, selectedProject],
    queryFn: async () => {
      // 1. Try Node.js Backend via Axios
      try {
        const params: any = {};
        if (selectedMonth && selectedMonth !== "all") params.month = selectedMonth;
        if (selectedClient && selectedClient !== "all") params.client_id = selectedClient;
        if (selectedProject && selectedProject !== "all") params.project_id = selectedProject;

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
        // Backend offline
      }

      // 2. Fall back to local store
      return getMonthlyPnL({
        month: selectedMonth,
        clientId: selectedClient,
        projectId: selectedProject,
      });
    },
  });

  // Query payroll items for disbursement tab
  const { data: payments = [], isLoading: isPaymentsLoading } = useQuery({
    queryKey: ["payments-record-list"],
    queryFn: async () => {
      try {
        const res = await payrollApi.getAll();
        if (res?.success && Array.isArray(res.data)) {
          return res.data.flatMap((payroll: any) =>
            (payroll.items || []).map((item: any) => ({
              ...item,
              payrolls: {
                id: payroll.id,
                payroll_month: payroll.payroll_month || `${payroll.year}-${String(payroll.month).padStart(2, "0")}`,
                status: payroll.status,
                vendors: payroll.vendors || payroll.client,
              },
            }))
          );
        }
      } catch {
        // ignore
      }
      return [];
    },
  });

  // Save P&L Record Mutation
  const savePnLMutation = useMutation({
    mutationFn: async (payload: typeof pnlFormData & { id?: string }) => {
      if (!payload.client_id) throw new Error("Client selection is mandatory");
      if (!payload.bill_no?.trim()) throw new Error("Bill Number is required");

      const parentClient = clients.find((c) => c.id === payload.client_id);
      const parentProject = projects.find((p) => p.id === payload.project_id);

      const computed = computeProfitLoss(payload, parentClient, parentProject);
      if (payload.id) {
        computed.id = payload.id;
      }

      // 1. Attempt Node.js Backend via Axios
      try {
        const backendPayload = {
          client_id: computed.client_id,
          project_id: computed.project_id || null,
          client_name: computed.client_name,
          gstin: computed.gstin,
          office_address: computed.office_address,
          state: computed.state,
          bill_no: computed.bill_no.trim(),
          month: computed.month,
          bill_date: computed.bill_date,
          billing_period: computed.billing_period,
          bill_amount: computed.bill_amount,
          igst: computed.igst,
          cgst: computed.cgst,
          sgst: computed.sgst,
          auto_calculate_tax: false,
          total: computed.total_bill,
          tds: computed.tds,
          ded: computed.deductions,
          net_receivable: computed.net_receivable,
          salary: computed.salary,
          epf: computed.epf,
          esic: computed.esic,
          pt: computed.pt,
          lef: computed.lef,
          site_maintainance: computed.site_maintenance,
          other_expen: computed.other_expenses,
          profit_after_all_expen: computed.profit_after_all_expenses,
          remarks: computed.remarks,
        };

        if (payload.id && !payload.id.startsWith("pnl-")) {
          const res = await pnlApi.update(payload.id, backendPayload);
          return res?.data || computed;
        } else {
          const res = await pnlApi.create(backendPayload);
          return res?.data || computed;
        }
      } catch (backendErr: any) {
        // If server responded with a validation/duplicate error, surface it to user
        if (backendErr?.response?.data?.message) {
          throw new Error(backendErr.response.data.message);
        }
        console.warn("Backend P&L save offline/deferred, saving in local store:", backendErr);
      }

      // 2. Fall back to local store only when backend is offline
      return saveMonthlyPnLRecord(computed);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["monthly-pnl-records"] });
      queryClient.invalidateQueries({ queryKey: ["reports-pnl"] });
      queryClient.invalidateQueries({ queryKey: ["account-summary-report"] });
      setIsAddPnLOpen(false);
      setEditPnLRecord(null);
      resetPnLForm();
      toast.success(editPnLRecord ? "Profit & Loss record updated" : "Client billing & profit statement recorded");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to save record");
    },
  });

  // Record Disbursement Mutation
  const recordMutation = useMutation({
    mutationFn: async ({
      id,
      payrollStatus,
      payload,
    }: {
      id: string;
      payrollStatus: string;
      payload: typeof paymentForm;
    }) => {
      if (payrollStatus !== "approved") {
        throw new Error(
          "Payment recording is blocked. The Superadmin must approve the payroll batch first."
        );
      }

      // 1. Try Node.js backend
      try {
        await payrollApi.updateItemDisbursement(id, {
          payment_status: payload.payment_status,
          payment_mode: payload.payment_mode,
          payment_date: payload.payment_date,
          payment_reference: payload.payment_reference,
          payment_remarks: payload.payment_remarks,
        });
      } catch (backendErr: any) {
        if (backendErr?.response?.data?.message) {
          throw new Error(backendErr.response.data.message);
        }
        console.warn("Backend updateItemDisbursement:", backendErr);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments-record-list"] });
      setRecordDialog(null);
      toast.success("Payment recorded successfully");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to record payment");
    },
  });

  const getNextBillNo = () => {
    const prefix = `BLT/${format(new Date(), "yy-MM")}`;
    const nextNum = (pnlRecords || []).length + 1;
    return `${prefix}/${String(nextNum).padStart(3, "0")}`;
  };

  const resetPnLForm = () => {
    const defaultClientId = clients[0]?.id || "";
    const defaultProjectId =
      projects.find((p) => p.client_id === defaultClientId)?.id || "";
    setPnLFormData({
      ...initialPnLForm,
      bill_no: getNextBillNo(),
      client_id: defaultClientId,
      project_id: defaultProjectId,
    });
  };

  const openAddPnL = () => {
    setEditPnLRecord(null);
    resetPnLForm();
    setIsAddPnLOpen(true);
  };

  const openEditPnL = (rec: MonthlyProfitLoss) => {
    setEditPnLRecord(rec);
    setPnLFormData({
      bill_no: rec.bill_no,
      client_id: rec.client_id,
      project_id: rec.project_id || "",
      month: rec.month,
      bill_date: rec.bill_date,
      billing_period: rec.billing_period,
      bill_amount: rec.bill_amount,
      igst: rec.igst,
      cgst: rec.cgst,
      sgst: rec.sgst,
      tds: rec.tds,
      deductions: rec.deductions,
      salary: rec.salary,
      epf: rec.epf,
      esic: rec.esic,
      pt: rec.pt,
      lef: rec.lef,
      site_maintenance: rec.site_maintenance,
      other_expenses: rec.other_expenses,
      remarks: rec.remarks || "",
    });
    setIsAddPnLOpen(true);
  };

  // Auto-calculate taxes and deductions in P&L Form
  const handleBillAmountChange = (amount: number) => {
    const cgst = Math.round(amount * 0.09);
    const sgst = Math.round(amount * 0.09);
    const tds = Math.round(amount * 0.02);
    setPnLFormData((prev) => ({
      ...prev,
      bill_amount: amount,
      cgst,
      sgst,
      igst: 0,
      tds,
    }));
  };

  // Available month options derived from loaded P&L records + standard months
  const availableMonths = Array.from(
    new Set([
      ...pnlRecords.map((r) => (r.month || "").trim()).filter(Boolean),
      "2026-03",
      "2026-02",
      "2026-01",
    ])
  );

  // Filtered P&L Records
  const filteredPnL = pnlRecords.filter((r) => {
    const q = pnlSearchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (r.client_name || "").toLowerCase().includes(q) ||
      (r.bill_no || "").toLowerCase().includes(q) ||
      (r.project_name && r.project_name.toLowerCase().includes(q)) ||
      (r.district && r.district.toLowerCase().includes(q));
    const matchesMonth =
      selectedMonth === "all" ||
      (r.month || "").toLowerCase().includes(selectedMonth.toLowerCase()) ||
      (r.month || "").slice(0, 7) === selectedMonth.slice(0, 7);
    const matchesClient = selectedClient === "all" || r.client_id === selectedClient;
    const matchesProject = selectedProject === "all" || r.project_id === selectedProject;
    return matchesSearch && matchesMonth && matchesClient && matchesProject;
  });

  // Calculate Aggregates for P&L KPI Cards
  const totalBillAmountSum = filteredPnL.reduce((sum, r) => sum + r.bill_amount, 0);
  const totalNetReceivableSum = filteredPnL.reduce((sum, r) => sum + r.net_receivable, 0);
  const totalSalarySum = filteredPnL.reduce((sum, r) => sum + r.salary, 0);
  const totalStatutorySum = filteredPnL.reduce((sum, r) => sum + r.epf + r.esic + r.pt + r.lef, 0);
  const totalSiteExpensesSum = filteredPnL.reduce((sum, r) => sum + r.site_maintenance + r.other_expenses, 0);
  const totalExpenditureSum = filteredPnL.reduce((sum, r) => sum + r.total_expenditure, 0);
  const totalProfitSum = filteredPnL.reduce((sum, r) => sum + r.profit_after_all_expenses, 0);
  const overallMargin = totalBillAmountSum > 0 ? ((totalProfitSum / totalBillAmountSum) * 100).toFixed(1) : "0.0";

  // Filtered Disbursements
  const filteredPayments = payments.filter((p: any) => {
    const matchesSearch =
      p.employees?.full_name?.toLowerCase().includes(disbursementSearchTerm.toLowerCase()) ||
      p.employees?.employee_code?.toLowerCase().includes(disbursementSearchTerm.toLowerCase()) ||
      p.payrolls?.vendors?.name?.toLowerCase().includes(disbursementSearchTerm.toLowerCase());
    const matchesStatus =
      disbursementStatusFilter === "all" || p.payment_status === disbursementStatusFilter;
    return matchesSearch && matchesStatus;
  });

  // Handle Export Excel (Filtered P&L)
  const handleExportPnLExcel = () => {
    exportToExcel(
      "Monthly_Profit_Loss",
      filteredPnL.map((r, index) => ({
        "S No.": index + 1,
        "Client Name": r.client_name,
        Project: r.project_name || "General Account",
        GSTIN: r.gstin || "",
        District: r.district || "",
        State: r.state || "",
        "Bill No.": r.bill_no,
        Month: r.month,
        "Bill Date": r.bill_date,
        "Billing Period": r.billing_period,
        "Bill Amount": r.bill_amount,
        IGST: r.igst,
        CGST: r.cgst,
        SGST: r.sgst,
        "Total Bill": r.total_bill,
        TDS: r.tds,
        Deductions: r.deductions,
        "Net Receivable": r.net_receivable,
        "Salary Distributed": r.salary,
        EPF: r.epf,
        ESIC: r.esic,
        PT: r.pt,
        LEF: r.lef,
        "Site Maintenance": r.site_maintenance,
        "Other Expenses": r.other_expenses,
        "Total Expenditure": r.total_expenditure,
        "Profit After All Expenses": r.profit_after_all_expenses,
        "Profit Margin (%)": r.profit_margin_pct,
      })),
      "Profit & Loss"
    );
  };

  // Handle Export Excel (Filtered Disbursements)
  const handleExportDisbursementsExcel = () => {
    exportToExcel(
      "Employee_Salary_Disbursements",
      filteredPayments.map((item: any, index: number) => ({
        "S No.": index + 1,
        Employee: item.employees?.full_name || "—",
        "Employee Code": item.employees?.employee_code || "—",
        "Vendor / Client": item.payrolls?.vendors?.name || "—",
        "Bank Account": item.employees?.bank_account_number || "—",
        IFSC: item.employees?.bank_ifsc || "—",
        Month: item.payrolls?.payroll_month || "—",
        "Net Payable": Number(item.net_salary) || 0,
        "Disbursement Status": item.payment_status || "pending",
        "Payment Mode": item.payment_mode || "—",
        "Payment Date": item.payment_date || "—",
        "UTR / Reference": item.payment_reference || "—",
      })),
      "Disbursements"
    );
  };

  // Handle Export CSV
  const handleExportCSV = () => {
    const csvContent = generateMonthlyPnLCSV(filteredPnL);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Monthly_Profit_Loss_${format(new Date(), "yyyy_MM_dd")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Monthly Profit & Loss statement exported to CSV");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & Payment Operations"
        description="Oversee monthly client invoices, salary distribution expenditures, statutory remissions, and post-expense profitability."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "pnl" ? (
              <>
                <ExportExcelButton onClick={handleExportPnLExcel} />
                <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-1.5 h-8 text-xs">
                  <Download className="h-3.5 w-3.5 text-slate-600" /> CSV
                </Button>
                {canRecord && (
                  <Button size="sm" onClick={openAddPnL} className="gap-1.5 h-8 text-xs cursor-pointer">
                    <Plus className="h-4 w-4" /> New Client Bill & P&L
                  </Button>
                )}
              </>
            ) : (
              <ExportExcelButton onClick={handleExportDisbursementsExcel} />
            )}
          </div>
        }
      />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as any)} className="w-full">
        <TabsList className="grid w-full sm:w-[500px] grid-cols-2">
          <TabsTrigger value="pnl" className="gap-2 text-xs">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            Monthly Profit & Loss Statement
          </TabsTrigger>
          <TabsTrigger value="disbursements" className="gap-2 text-xs">
            <CreditCard className="h-4 w-4 text-blue-600" />
            Employee Salary Disbursements
          </TabsTrigger>
        </TabsList>

        {/* ─── TAB 1: MONTHLY PROFIT & LOSS STATEMENT ───────────────────────── */}
        <TabsContent value="pnl" className="mt-4 space-y-6">
          {/* Executive Profitability Metric Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                Total Billed Revenue
              </span>
              <p className="text-lg font-bold text-slate-900 mt-1">{INR.format(totalBillAmountSum)}</p>
              <span className="text-[10px] text-slate-400">Net Receivable: {INR.format(totalNetReceivableSum)}</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                Salary Distributed
              </span>
              <p className="text-lg font-bold text-blue-700 mt-1">{INR.format(totalSalarySum)}</p>
              <span className="text-[10px] text-blue-500">Paid out to deployed staff</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                EPF, ESIC, PT & LEF
              </span>
              <p className="text-lg font-bold text-amber-700 mt-1">{INR.format(totalStatutorySum)}</p>
              <span className="text-[10px] text-amber-600">Statutory remissions</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                Site & Other Expen.
              </span>
              <p className="text-lg font-bold text-slate-700 mt-1">{INR.format(totalSiteExpensesSum)}</p>
              <span className="text-[10px] text-slate-400">Total Exp: {INR.format(totalExpenditureSum)}</span>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-xl border border-emerald-300 bg-emerald-50/70 p-3.5 shadow-xs">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center justify-between">
                <span>Profit After All Expen.</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-200 text-emerald-800">
                  {overallMargin}%
                </span>
              </span>
              <p className="text-lg font-extrabold text-emerald-900 mt-1">{INR.format(totalProfitSum)}</p>
              <span className="text-[10px] text-emerald-700 font-medium">Net business surplus</span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
            <div className="relative min-w-[240px] flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search Bill No, client, district, project..."
                value={pnlSearchTerm}
                onChange={(e) => setPnlSearchTerm(e.target.value)}
                className="pl-8 text-xs h-8"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Month Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">Month:</span>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
                >
                  <option value="all">All Months</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Client Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">Client:</span>
                <select
                  value={selectedClient}
                  onChange={(e) => setSelectedClient(e.target.value)}
                  className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none max-w-[180px]"
                >
                  <option value="all">All Clients</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Project Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">Project:</span>
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none max-w-[180px]"
                >
                  <option value="all">All Projects</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Profit & Loss Table */}
          {isPnLLoading ? (
            <LoadingState message="Calculating monthly profit & loss registers..." />
          ) : filteredPnL.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No billing or P&L records"
              description="Record a client bill and allocate distributed staff wages to compute net profitability."
              action={
                canRecord ? (
                  <Button onClick={openAddPnL} size="sm">
                    Record Bill & P&L
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-x-auto">
              <Table className="min-w-[1200px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 text-[11px]">
                    <TableHead className="w-12 text-center font-bold">S No.</TableHead>
                    <TableHead className="font-bold">Client & Project</TableHead>
                    <TableHead className="font-bold">State & District</TableHead>
                    <TableHead className="font-bold">Bill No. & Date</TableHead>
                    <TableHead className="font-bold text-right">Bill Amount</TableHead>
                    <TableHead className="font-bold text-right">CGST / SGST</TableHead>
                    <TableHead className="font-bold text-right">Total Bill</TableHead>
                    <TableHead className="font-bold text-right">TDS</TableHead>
                    <TableHead className="font-bold text-right text-blue-700">Net Receivable</TableHead>
                    <TableHead className="font-bold text-right text-rose-700">Salary Dist.</TableHead>
                    <TableHead className="font-bold text-right">EPF & ESIC</TableHead>
                    <TableHead className="font-bold text-right">PT & LEF</TableHead>
                    <TableHead className="font-bold text-right">Site & Misc</TableHead>
                    <TableHead className="font-bold text-right text-emerald-700 bg-emerald-50/50">
                      Profit After All Expen.
                    </TableHead>
                    <TableHead className="text-center font-bold">Margin</TableHead>
                    <TableHead className="text-right font-bold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs">
                  {filteredPnL.map((rec, index) => (
                    <TableRow key={rec.id} className="hover:bg-slate-50/60">
                      <TableCell className="text-center font-mono text-slate-500">{index + 1}</TableCell>
                      <TableCell>
                        <p className="font-semibold text-slate-800">{rec.client_name}</p>
                        {rec.project_name && (
                          <p className="text-[11px] text-indigo-600 flex items-center gap-1">
                            <Briefcase className="h-3 w-3" />
                            {rec.project_name}
                          </p>
                        )}
                        <p className="text-[10px] text-slate-400 font-mono">{rec.gstin}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-800">{rec.district || "—"}</p>
                        <p className="text-[11px] text-slate-500">{rec.state || "—"}</p>
                      </TableCell>
                      <TableCell>
                        <p className="font-mono font-semibold text-slate-800">{rec.bill_no}</p>
                        <p className="text-[11px] text-slate-500">{rec.bill_date}</p>
                        <p className="text-[10px] text-slate-400">{rec.billing_period}</p>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {INR.format(rec.bill_amount)}
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-slate-600">
                        {INR.format(rec.cgst)} / {INR.format(rec.sgst)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-slate-900">
                        {INR.format(rec.total_bill)}
                      </TableCell>
                      <TableCell className="text-right text-rose-600">
                        -{INR.format(rec.tds)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-blue-700 bg-blue-50/30">
                        {INR.format(rec.net_receivable)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-rose-700">
                        {INR.format(rec.salary)}
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-slate-700">
                        {INR.format(rec.epf + rec.esic)}
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-slate-700">
                        {INR.format(rec.pt + rec.lef)}
                      </TableCell>
                      <TableCell className="text-right text-[11px] text-slate-700">
                        {INR.format(rec.site_maintenance + rec.other_expenses)}
                      </TableCell>
                      <TableCell className="text-right font-extrabold text-emerald-800 bg-emerald-50/70">
                        {INR.format(rec.profit_after_all_expenses)}
                      </TableCell>
                      <TableCell className="text-center font-semibold text-emerald-700">
                        {rec.profit_margin_pct}%
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setViewPnLRecord(rec)}
                          >
                            <Eye className="h-3.5 w-3.5 text-slate-600" />
                          </Button>
                          {canRecord && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => openEditPnL(rec)}
                              >
                                <Edit className="h-3.5 w-3.5 text-slate-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-rose-600"
                                onClick={async () => {
                                  try {
                                    await pnlApi.delete(rec.id);
                                  } catch {
                                    // ignore
                                  }
                                  deleteMonthlyPnLRecord(rec.id);
                                  queryClient.invalidateQueries({ queryKey: ["monthly-pnl-records"] });
                                  toast.success("Billing & P&L record removed");
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* ─── TAB 2: EMPLOYEE SALARY DISBURSEMENTS ─────────────────────────── */}
        <TabsContent value="disbursements" className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Search employee, vendor, code..."
                value={disbursementSearchTerm}
                onChange={(e) => setDisbursementSearchTerm(e.target.value)}
                className="pl-8 text-xs h-8"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Status:</span>
              <select
                value={disbursementStatusFilter}
                onChange={(e) => setDisbursementStatusFilter(e.target.value)}
                className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="all">All Disbursements</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>
          </div>

          {isPaymentsLoading ? (
            <LoadingState message="Loading disbursement records..." />
          ) : filteredPayments.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No disbursement items found"
              description="Payroll payouts will appear here once payroll batches are submitted or approved."
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75 text-xs">
                    <TableHead className="font-semibold">Employee</TableHead>
                    <TableHead className="font-semibold">Vendor / Client</TableHead>
                    <TableHead className="font-semibold">Bank Details</TableHead>
                    <TableHead className="font-semibold">Month</TableHead>
                    <TableHead className="font-semibold text-right">Net Payable</TableHead>
                    <TableHead className="font-semibold">Disbursement Status</TableHead>
                    <TableHead className="text-right font-semibold">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs">
                  {filteredPayments.map((item: any) => {
                    const isApproved = item.payrolls?.status === "approved";
                    const isPaid = item.payment_status === "paid";
                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/50">
                        <TableCell>
                          <p className="font-semibold text-slate-800">{item.employees?.full_name}</p>
                          <p className="text-[11px] text-slate-500 font-mono">
                            {item.employees?.employee_code}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="text-slate-700">{item.payrolls?.vendors?.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {item.payrolls?.vendors?.code}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="font-mono text-slate-700">
                            A/C: {item.employees?.bank_account_number || "—"}
                          </p>
                          <p className="text-[10px] font-mono text-slate-400">
                            IFSC: {item.employees?.bank_ifsc || "—"}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-slate-700">
                            {item.payrolls?.payroll_month}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-bold text-slate-900">
                          {INR.format(item.net_salary)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.payment_status} />
                        </TableCell>
                        <TableCell className="text-right">
                          {canRecord && (
                            <Button
                              size="sm"
                              variant={isPaid ? "outline" : "default"}
                              className="h-7 text-xs"
                              disabled={!isApproved && !isPaid}
                              onClick={() => {
                                setRecordDialog(item);
                                setPaymentForm({
                                  payment_mode: item.payment_mode || "bank_transfer",
                                  payment_date: item.payment_date || format(new Date(), "yyyy-MM-dd"),
                                  payment_reference: item.payment_reference || "",
                                  payment_remarks: item.payment_remarks || "",
                                  payment_status: "paid",
                                });
                              }}
                            >
                              {isPaid ? "Update Remit" : "Record Payment"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── ADD / EDIT CLIENT BILL & PROFIT-LOSS MODAL ─────────────────────── */}
      <Dialog open={isAddPnLOpen} onOpenChange={setIsAddPnLOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editPnLRecord ? "Edit Client Bill & P&L Statement" : "Record Client Invoice & Profit Statement"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-3">
            {/* Row 1: Client & Project */}
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Principal Client *</Label>
              <select
                value={pnlFormData.client_id}
                onChange={(e) => {
                  const selClient = clients.find((c) => c.id === e.target.value);
                  const clientProjects = projects.filter((p) => p.client_id === e.target.value);
                  setPnLFormData((prev) => ({
                    ...prev,
                    client_id: e.target.value,
                    project_id: clientProjects[0]?.id || "",
                  }));
                }}
                className="w-full h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
                required
              >
                <option value="">Select Principal Client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.district})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Allocated Project</Label>
              <select
                value={pnlFormData.project_id}
                onChange={(e) => setPnLFormData({ ...pnlFormData, project_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="">General Client Account</option>
                {projects
                  .filter((p) => !pnlFormData.client_id || p.client_id === pnlFormData.client_id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>

            {/* Row 2: Invoicing Details */}
            <div className="space-y-1">
              <Label className="text-xs">Bill / Invoice No. *</Label>
              <Input
                value={pnlFormData.bill_no}
                onChange={(e) => setPnLFormData({ ...pnlFormData, bill_no: e.target.value })}
                placeholder="e.g. VMART/25-26/051"
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Billing Month (YYYY-MM-DD)</Label>
              <Input
                type="date"
                value={pnlFormData.month}
                onChange={(e) => setPnLFormData({ ...pnlFormData, month: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Bill Date</Label>
              <Input
                type="date"
                value={pnlFormData.bill_date}
                onChange={(e) => setPnLFormData({ ...pnlFormData, bill_date: e.target.value })}
              />
            </div>

            <div className="space-y-1 sm:col-span-3">
              <Label className="text-xs">Billing Period Description</Label>
              <Input
                value={pnlFormData.billing_period}
                onChange={(e) => setPnLFormData({ ...pnlFormData, billing_period: e.target.value })}
                placeholder="e.g. 01/03/2026 - 31/03/2026"
              />
            </div>

            {/* Invoicing Section Header */}
            <div className="sm:col-span-3 bg-slate-100 p-2 rounded-md font-semibold text-xs text-slate-800">
              Client Billing & Tax Details
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Bill Amount (Taxable Base) *</Label>
              <Input
                type="number"
                value={pnlFormData.bill_amount}
                onChange={(e) => handleBillAmountChange(Number(e.target.value))}
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">CGST (9%)</Label>
              <Input
                type="number"
                value={pnlFormData.cgst}
                onChange={(e) => setPnLFormData({ ...pnlFormData, cgst: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">SGST (9%)</Label>
              <Input
                type="number"
                value={pnlFormData.sgst}
                onChange={(e) => setPnLFormData({ ...pnlFormData, sgst: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">IGST (if Inter-State)</Label>
              <Input
                type="number"
                value={pnlFormData.igst}
                onChange={(e) => setPnLFormData({ ...pnlFormData, igst: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">TDS Deduction (2%)</Label>
              <Input
                type="number"
                value={pnlFormData.tds}
                onChange={(e) => setPnLFormData({ ...pnlFormData, tds: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Other Deductions</Label>
              <Input
                type="number"
                value={pnlFormData.deductions}
                onChange={(e) => setPnLFormData({ ...pnlFormData, deductions: Number(e.target.value) })}
              />
            </div>

            {/* Expenditure Section Header */}
            <div className="sm:col-span-3 bg-slate-100 p-2 rounded-md font-semibold text-xs text-slate-800 flex items-center justify-between">
              <span>Direct Expenditure & Salary Distribution</span>
              <span className="text-[11px] font-normal text-slate-500">
                Wages disbursed to workforce + statutory compliance
              </span>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-rose-700">Salary Distributed *</Label>
              <Input
                type="number"
                value={pnlFormData.salary}
                onChange={(e) => setPnLFormData({ ...pnlFormData, salary: Number(e.target.value) })}
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">EPF Remittance</Label>
              <Input
                type="number"
                value={pnlFormData.epf}
                onChange={(e) => setPnLFormData({ ...pnlFormData, epf: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">ESIC Contribution</Label>
              <Input
                type="number"
                value={pnlFormData.esic}
                onChange={(e) => setPnLFormData({ ...pnlFormData, esic: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Professional Tax (PT)</Label>
              <Input
                type="number"
                value={pnlFormData.pt}
                onChange={(e) => setPnLFormData({ ...pnlFormData, pt: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Labour Welfare / LEF</Label>
              <Input
                type="number"
                value={pnlFormData.lef}
                onChange={(e) => setPnLFormData({ ...pnlFormData, lef: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Site Maintainance</Label>
              <Input
                type="number"
                value={pnlFormData.site_maintenance}
                onChange={(e) => setPnLFormData({ ...pnlFormData, site_maintenance: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Other Expenses</Label>
              <Input
                type="number"
                value={pnlFormData.other_expenses}
                onChange={(e) => setPnLFormData({ ...pnlFormData, other_expenses: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Remarks / Notes</Label>
              <Input
                value={pnlFormData.remarks}
                onChange={(e) => setPnLFormData({ ...pnlFormData, remarks: e.target.value })}
                placeholder="Notes on billing and payouts"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddPnLOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                savePnLMutation.mutate(
                  editPnLRecord ? { ...pnlFormData, id: editPnLRecord.id } : pnlFormData
                )
              }
              disabled={savePnLMutation.isPending || !pnlFormData.client_id || !pnlFormData.bill_no}
            >
              {savePnLMutation.isPending
                ? "Saving..."
                : editPnLRecord
                ? "Update P&L Entry"
                : "Save & Compute P&L"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── VIEW P&L STATEMENT MODAL ─────────────────────────────────────── */}
      <Dialog open={!!viewPnLRecord} onOpenChange={() => setViewPnLRecord(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              <span>Profit & Loss Breakdown — Bill #{viewPnLRecord?.bill_no}</span>
            </DialogTitle>
          </DialogHeader>
          {viewPnLRecord && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-400 font-medium">Client:</span>
                  <p className="font-semibold text-slate-800">{viewPnLRecord.client_name}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Project:</span>
                  <p className="font-semibold text-slate-800">{viewPnLRecord.project_name || "General Account"}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">State & District:</span>
                  <p className="text-slate-700">
                    {viewPnLRecord.district || "—"}, {viewPnLRecord.state || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Billing Period:</span>
                  <p className="text-slate-700">{viewPnLRecord.billing_period}</p>
                </div>
              </div>

              {/* Invoicing Breakdown */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3 py-1.5 font-bold text-slate-800">
                  Revenue & Net Receivable Breakdown
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Bill Amount (Taxable Value):</span>
                    <span className="font-semibold">{INR.format(viewPnLRecord.bill_amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">CGST (9%) + SGST (9%):</span>
                    <span>
                      {INR.format(viewPnLRecord.cgst)} + {INR.format(viewPnLRecord.sgst)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold border-t border-slate-200 pt-1">
                    <span>Total Invoice Value:</span>
                    <span>{INR.format(viewPnLRecord.total_bill)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>Less: TDS Withholding:</span>
                    <span>-{INR.format(viewPnLRecord.tds)}</span>
                  </div>
                  {viewPnLRecord.deductions > 0 && (
                    <div className="flex justify-between text-rose-600">
                      <span>Less: Other Client Deductions:</span>
                      <span>-{INR.format(viewPnLRecord.deductions)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-extrabold text-blue-700 border-t border-slate-200 pt-1 text-sm">
                    <span>Net Cash Receivable:</span>
                    <span>{INR.format(viewPnLRecord.net_receivable)}</span>
                  </div>
                </div>
              </div>

              {/* Expenditure Breakdown */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-100 px-3 py-1.5 font-bold text-slate-800">
                  Staffing & Operating Expenditures
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex justify-between text-rose-700 font-semibold">
                    <span>Wages & Salary Distributed:</span>
                    <span>{INR.format(viewPnLRecord.salary)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">EPF & ESIC Contributions:</span>
                    <span>
                      {INR.format(viewPnLRecord.epf)} + {INR.format(viewPnLRecord.esic)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Professional Tax (PT) & LEF:</span>
                    <span>
                      {INR.format(viewPnLRecord.pt)} + {INR.format(viewPnLRecord.lef)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Site Maintenance & Miscellaneous:</span>
                    <span>
                      {INR.format(viewPnLRecord.site_maintenance)} + {INR.format(viewPnLRecord.other_expenses)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1">
                    <span>Total Direct Expenditure:</span>
                    <span>{INR.format(viewPnLRecord.total_expenditure)}</span>
                  </div>
                </div>
              </div>

              {/* Final Profit Card */}
              <div className="bg-emerald-50 border border-emerald-300 p-3.5 rounded-lg flex items-center justify-between text-sm">
                <div>
                  <span className="text-emerald-800 font-bold uppercase text-[11px]">
                    Net Profit After All Expenses
                  </span>
                  <p className="text-xl font-extrabold text-emerald-950 mt-0.5">
                    {INR.format(viewPnLRecord.profit_after_all_expenses)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-emerald-700 font-medium">Profit Margin</span>
                  <p className="text-lg font-bold text-emerald-800">{viewPnLRecord.profit_margin_pct}%</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewPnLRecord(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── RECORD PAYMENT MODAL ─────────────────────────────────────────── */}
      <Dialog open={!!recordDialog} onOpenChange={() => setRecordDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Employee Salary Remittance</DialogTitle>
          </DialogHeader>
          {recordDialog && (
            <div className="space-y-4 py-2">
              <div className="rounded-lg bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-800">{recordDialog.employees?.full_name}</p>
                <p className="text-slate-500">
                  {recordDialog.employees?.employee_code} • {recordDialog.payrolls?.vendors?.name}
                </p>
                <p className="mt-2 text-sm font-bold text-emerald-600">
                  Amount: {INR.format(recordDialog.net_salary)}
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs">Payment Date</Label>
                  <Input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, payment_date: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Payment Mode</Label>
                  <select
                    value={paymentForm.payment_mode}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, payment_mode: e.target.value })
                    }
                    className="w-full h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
                  >
                    <option value="bank_transfer">Direct Bank Transfer / NEFT / RTGS</option>
                    <option value="cheque">Cheque</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">UTR / Reference Number</Label>
                  <Input
                    value={paymentForm.payment_reference}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, payment_reference: e.target.value })
                    }
                    placeholder="e.g. UTR1234567890"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecordDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                recordMutation.mutate({
                  id: recordDialog.id,
                  payrollStatus: recordDialog.payrolls?.status,
                  payload: paymentForm,
                })
              }
              disabled={recordMutation.isPending}
            >
              {recordMutation.isPending ? "Recording..." : "Confirm Remittance"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
