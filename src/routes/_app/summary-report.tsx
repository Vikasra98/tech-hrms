import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Home,
  UserCheck,
  FileText,
  ArrowRightCircle,
  Layers,
  Printer,
  ChevronUp,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { reportsApi, employeesApi, payrollApi, clientsApi, projectsApi, pnlApi } from "@/lib/api-client";
import { exportMultiSheetExcel } from "@/lib/excel-export";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { LoadingState } from "@/components/shared/LoadingState";
import { SummaryPieCard } from "@/components/reports/SummaryPieCard";
import {
  buildSummaryReportFromLocal,
  formatAmount2,
  getSummaryChartColor,
  type AccountSummaryReportData,
  type PieSliceItem,
} from "@/lib/summary-report-analytics";
import { getClients, getMonthlyPnL, getProjects } from "@/lib/client-project-pnl-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/summary-report")({
  component: SummaryReportPage,
});

type SectionKey =
  | "billing"
  | "payroll"
  | "receivables"
  | "deductions"
  | "tax"
  | "workTypeSalary"
  | "expenseWise"
  | "grandRevenue"
  | "grandExpense";

const ALL_SECTIONS: SectionKey[] = [
  "billing",
  "payroll",
  "receivables",
  "deductions",
  "tax",
  "workTypeSalary",
  "expenseWise",
  "grandRevenue",
  "grandExpense",
];

function SummarySection({
  title,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-slate-200 first:border-t-0">
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          "flex w-full items-center justify-between px-4 py-3 text-left transition-colors cursor-pointer",
          isOpen
            ? "bg-sky-50/90 text-blue-700 hover:bg-sky-100/70"
            : "bg-white text-slate-800 hover:bg-slate-50"
        )}
      >
        <span className="text-xs sm:text-sm font-bold tracking-wide uppercase">{title}</span>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 text-blue-600 shrink-0" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-600 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="bg-slate-50/40 p-3 sm:p-4">
          <div className="rounded-lg border border-slate-200/80 bg-white p-4 sm:p-6 shadow-2xs">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

function MetricRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-xs sm:text-[13px]">
      <span className="font-bold uppercase tracking-wide text-slate-700">{label}</span>
      <span className="font-medium tabular-nums text-slate-600">{value}</span>
    </div>
  );
}

function SummaryReportPage() {
  // Draft inputs vs applied filters (applied when clicking "Go")
  const [draftFrom, setDraftFrom] = useState<string>("");
  const [draftTo, setDraftTo] = useState<string>("");
  const [draftClientId, setDraftClientId] = useState<string>("all");
  const [draftProjectId, setDraftProjectId] = useState<string>("all");

  const [appliedFilters, setAppliedFilters] = useState({
    from: "",
    to: "",
    client_id: "all",
    project_id: "all",
  });

  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    billing: true,
    payroll: true,
    receivables: true,
    deductions: true,
    tax: true,
    workTypeSalary: true,
    expenseWise: true,
    grandRevenue: true,
    grandExpense: true,
  });

  const allOpen = ALL_SECTIONS.every((k) => openSections[k]);

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleAllSummary = () => {
    const nextState = !allOpen;
    const updated = {} as Record<SectionKey, boolean>;
    for (const key of ALL_SECTIONS) updated[key] = nextState;
    setOpenSections(updated);
  };

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedFilters({
      from: draftFrom,
      to: draftTo,
      client_id: draftClientId,
      project_id: draftProjectId,
    });
  };

  const handleResetFilters = () => {
    setDraftFrom("");
    setDraftTo("");
    setDraftClientId("all");
    setDraftProjectId("all");
    setAppliedFilters({
      from: "",
      to: "",
      client_id: "all",
      project_id: "all",
    });
  };

  const { data: summaryData, isLoading, isFetching } = useQuery<AccountSummaryReportData>({
    queryKey: ["account-summary-report", appliedFilters],
    queryFn: async () => {
      try {
        const params: Record<string, string> = {};
        if (appliedFilters.from) params["from"] = appliedFilters.from;
        if (appliedFilters.to) params["to"] = appliedFilters.to;
        if (appliedFilters.client_id !== "all") params["client_id"] = appliedFilters.client_id;
        if (appliedFilters.project_id !== "all") params["project_id"] = appliedFilters.project_id;

        const res = await reportsApi.getSummary(params);
        if (res?.success && res.data) {
          const d: AccountSummaryReportData = res.data;
          // If backend database is empty (no P&L & no employees yet), supplement with local store fallback
          const hasBackendData =
            d.billingSummary.totalInvoiceQty > 0 ||
            d.billingSummary.totalWorkforceQty > 0 ||
            d.billingSummary.totalProjectQty > 0;
          if (hasBackendData) {
            return d;
          }
        }
      } catch {
        // Backend offline or unavailable — fall through to aggregated local/API fallback
      }

      // Fallback: gather from individual APIs if available, else local store
      const [clientsRes, projectsRes, empRes, payrollRes, pnlRes] = await Promise.allSettled([
        clientsApi.getAll(),
        projectsApi.getAll(),
        employeesApi.getAll(),
        payrollApi.getAll(),
        pnlApi.getAll(),
      ]);

      const localClients = getClients();
      const localProjects = getProjects();
      const localPnL = getMonthlyPnL();

      const clients =
        clientsRes.status === "fulfilled" && clientsRes.value?.data?.length
          ? clientsRes.value.data
          : localClients;
      const projects =
        projectsRes.status === "fulfilled" && projectsRes.value?.data?.length
          ? projectsRes.value.data
          : localProjects;
      const employees =
        empRes.status === "fulfilled" && Array.isArray(empRes.value?.data) ? empRes.value.data : [];
      const payrolls =
        payrollRes.status === "fulfilled" && Array.isArray(payrollRes.value?.data)
          ? payrollRes.value.data
          : [];
      const payrollItems = payrolls.flatMap((p: any) => p.items || []);

      const pnlRecords =
        pnlRes.status === "fulfilled" && pnlRes.value?.data?.length
          ? pnlRes.value.data.map((r: any) => ({
              ...r,
              total_bill: Number(r.total_bill ?? r.total) || 0,
              deductions: Number(r.deductions ?? r.ded) || 0,
              site_maintenance: Number(r.site_maintenance ?? r.site_maintainance) || 0,
              other_expenses: Number(r.other_expenses ?? r.other_expen) || 0,
              profit_after_all_expenses: Number(r.profit_after_all_expenses ?? r.profit_after_all_expen) || 0,
            }))
          : localPnL;

      return buildSummaryReportFromLocal({
        from: appliedFilters.from || undefined,
        to: appliedFilters.to || undefined,
        clientId: appliedFilters.client_id,
        projectId: appliedFilters.project_id,
        clients,
        projects,
        pnlRecords,
        employees,
        payrollItems,
      });
    },
  });

  // Available projects filtered by draftClientId for the dropdown
  const dropdownProjects = useMemo(() => {
    const all = summaryData?.projects || getProjects();
    if (draftClientId === "all") return all;
    return all.filter((p) => p.client_id === draftClientId);
  }, [summaryData?.projects, draftClientId]);

  const dropdownClients = useMemo(() => {
    return summaryData?.clients || getClients();
  }, [summaryData?.clients]);

  const handlePrint = () => {
    // Ensure all sections are expanded before printing
    const expanded = {} as Record<SectionKey, boolean>;
    for (const key of ALL_SECTIONS) expanded[key] = true;
    setOpenSections(expanded);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  const handleExportSummaryExcel = () => {
    if (!summaryData) return;
    exportMultiSheetExcel("Account_Summary_Report", [
      {
        name: "Account Summary",
        rows: [
          { Section: "Billing & Invoicing", Metric: "Total Billing Amount", Value: summaryData.billingSummary.totalBillingAmount },
          { Section: "Billing & Invoicing", Metric: "Total Net Receivable", Value: summaryData.billingSummary.totalNetReceivable },
          { Section: "Billing & Invoicing", Metric: "Total Gross Billing", Value: summaryData.billingSummary.totalGrossAmount },
          { Section: "Billing & Invoicing", Metric: "Total Workforce Qty", Value: summaryData.billingSummary.totalWorkforceQty },
          { Section: "Billing & Invoicing", Metric: "Total Invoice Qty", Value: summaryData.billingSummary.totalInvoiceQty },
          { Section: "Billing & Invoicing", Metric: "Total Project Qty", Value: summaryData.billingSummary.totalProjectQty },
          { Section: "Payroll Disbursement", Metric: "Paid / Bank Disbursed", Value: summaryData.payrollDisbursement.paidAmount },
          { Section: "Payroll Disbursement", Metric: "Pending / Hold", Value: summaryData.payrollDisbursement.pendingAmount + summaryData.payrollDisbursement.onHoldAmount },
          { Section: "Receivables & Profitability", Metric: "Total Project Expenditure", Value: summaryData.receivablesAndCollection.totalExpenditure },
          { Section: "Receivables & Profitability", Metric: "Total Net Profit", Value: summaryData.receivablesAndCollection.totalNetProfit },
          { Section: "Deductions & Hold", Metric: "Total TDS Deducted", Value: summaryData.deductionsAndHold.totalTdsAmount },
          { Section: "Deductions & Hold", Metric: "Billing Deductions", Value: summaryData.deductionsAndHold.totalBillingDeductions },
          { Section: "Deductions & Hold", Metric: "Payroll Deductions", Value: summaryData.deductionsAndHold.totalPayrollDeductions },
          { Section: "Tax & GST", Metric: "Total IGST", Value: summaryData.taxBreakdown.totalIgst },
          { Section: "Tax & GST", Metric: "Total CGST", Value: summaryData.taxBreakdown.totalCgst },
          { Section: "Tax & GST", Metric: "Total SGST", Value: summaryData.taxBreakdown.totalSgst },
          { Section: "Grand Totals", Metric: "Grand Gross Amount", Value: summaryData.grandRevenue.grandTotalAmount },
          { Section: "Grand Totals", Metric: "Grand Total Expense", Value: summaryData.grandExpenses.grandTotalExpense },
        ],
      },
      {
        name: "Work Type Salary",
        rows: summaryData.workTypeSalary.map((w, idx) => ({
          "S No.": idx + 1,
          "Work Type": w.workType,
          Qty: w.qty,
          Amount: w.amount,
        })),
      },
      {
        name: "Expense Wise Sum",
        rows: summaryData.expenseWiseSum.map((e, idx) => ({
          "S No.": idx + 1,
          "Expense Name": e.name,
          Amount: e.amount,
        })),
      },
    ]);
  };

  if (isLoading || !summaryData) {
    return <LoadingState message="Compiling project & financial summary report..." />;
  }

  // Build chart series for each section
  const payrollChartItems: PieSliceItem[] = [
    {
      name: "Bank / Paid",
      value: summaryData.payrollDisbursement.paidAmount,
      color: getSummaryChartColor(0),
    },
    {
      name: "Pending / Cash",
      value: summaryData.payrollDisbursement.pendingAmount + summaryData.payrollDisbursement.onHoldAmount,
      color: getSummaryChartColor(1),
    },
  ];

  const receivablesChartItems: PieSliceItem[] = [
    {
      name: "Expenditure",
      value: summaryData.receivablesAndCollection.totalExpenditure,
      color: getSummaryChartColor(0),
    },
    {
      name: "Net Profit",
      value: Math.max(0, summaryData.receivablesAndCollection.totalNetProfit),
      color: getSummaryChartColor(1),
    },
  ];

  const deductionsChartItems: PieSliceItem[] = [
    {
      name: "TDS",
      value: summaryData.deductionsAndHold.totalTdsAmount,
      color: getSummaryChartColor(0),
    },
    {
      name: "Billing Ded.",
      value: summaryData.deductionsAndHold.totalBillingDeductions,
      color: getSummaryChartColor(1),
    },
    {
      name: "Payroll Ded.",
      value: summaryData.deductionsAndHold.totalPayrollDeductions,
      color: getSummaryChartColor(2),
    },
  ];

  const taxChartItems: PieSliceItem[] = [
    {
      name: "IGST",
      value: summaryData.taxBreakdown.totalIgst,
      color: getSummaryChartColor(0),
    },
    {
      name: "CGST",
      value: summaryData.taxBreakdown.totalCgst,
      color: getSummaryChartColor(1),
    },
    {
      name: "SGST",
      value: summaryData.taxBreakdown.totalSgst,
      color: getSummaryChartColor(2),
    },
  ];

  const workTypeChartItems: PieSliceItem[] = summaryData.workTypeSalary.map((row, idx) => ({
    name: row.workType,
    value: row.amount,
    color: getSummaryChartColor(idx),
  }));

  const expenseChartItems: PieSliceItem[] = summaryData.expenseWiseSum.map((row, idx) => ({
    name: row.name,
    value: row.amount,
    color: getSummaryChartColor(idx),
  }));

  const grandRevenueChartItems: PieSliceItem[] = [
    {
      name: "Base Billing",
      value: summaryData.grandRevenue.grandBaseBilling,
      color: getSummaryChartColor(0),
    },
    {
      name: "GST Taxes",
      value: summaryData.grandRevenue.grandGstAmount,
      color: getSummaryChartColor(1),
    },
  ];

  const grandExpenseChartItems: PieSliceItem[] = [
    {
      name: "Salary",
      value: summaryData.grandExpenses.grandSalaryAmount,
      color: getSummaryChartColor(0),
    },
    {
      name: "Statutory",
      value: summaryData.grandExpenses.grandStatutoryAmount,
      color: getSummaryChartColor(1),
    },
    {
      name: "Site & Other",
      value:
        summaryData.grandExpenses.grandSiteMaintenance +
        summaryData.grandExpenses.grandOtherExpenses,
      color: getSummaryChartColor(2),
    },
  ];

  return (
    <div className="space-y-4 pb-8 print:space-y-2 print:pb-0">
      {/* Top Breadcrumb + Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Title & Icon Breadcrumb */}
        <div className="flex items-center gap-3 text-slate-600">
          <h1 className="text-sm sm:text-base font-semibold tracking-wide text-slate-700 uppercase">
            Summary Report
          </h1>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-1.5 text-slate-500">
            <Link to="/dashboard" className="hover:text-blue-600 transition-colors" title="Dashboard">
              <Home className="h-4 w-4 text-blue-500" />
            </Link>
            <span className="text-xs text-slate-400">&gt;</span>
            <Link to="/vendors" className="hover:text-blue-600 transition-colors" title="Clients & Projects">
              <UserCheck className="h-4 w-4 text-slate-600" />
            </Link>
            <span className="text-xs text-slate-400">&gt;</span>
            <FileText className="h-4 w-4 text-slate-600" />
          </div>
        </div>

        {/* Right Filter Controls */}
        <form
          onSubmit={handleApplyFilters}
          className="flex flex-wrap items-center gap-2 print:hidden"
        >
          {/* Client Selector */}
          <select
            value={draftClientId}
            onChange={(e) => {
              setDraftClientId(e.target.value);
              setDraftProjectId("all");
            }}
            aria-label="Filter by Client"
            className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 shadow-2xs focus:border-blue-500 focus:outline-none max-w-[170px]"
          >
            <option value="all">All Clients</option>
            {dropdownClients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {/* Project Selector */}
          <select
            value={draftProjectId}
            onChange={(e) => setDraftProjectId(e.target.value)}
            aria-label="Filter by Project"
            className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 shadow-2xs focus:border-blue-500 focus:outline-none max-w-[180px]"
          >
            <option value="all">All Projects</option>
            {dropdownProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* From Date */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="summary-from-date" className="text-xs font-medium text-slate-600">
              From
            </label>
            <input
              id="summary-from-date"
              type="date"
              value={draftFrom}
              onChange={(e) => setDraftFrom(e.target.value)}
              className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 shadow-2xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* To Date */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="summary-to-date" className="text-xs font-medium text-slate-600">
              To
            </label>
            <input
              id="summary-to-date"
              type="date"
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
              className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 shadow-2xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Go Button */}
          <button
            type="submit"
            disabled={isFetching}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
          >
            <ArrowRightCircle className="h-3.5 w-3.5" />
            <span>{isFetching ? "Loading..." : "Go"}</span>
          </button>

          {/* Show Summary (Expand / Collapse All) */}
          <button
            type="button"
            onClick={handleToggleAllSummary}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{allOpen ? "Collapse All" : "Show Summary"}</span>
          </button>

          {/* Reset Filters */}
          {(appliedFilters.from ||
            appliedFilters.to ||
            appliedFilters.client_id !== "all" ||
            appliedFilters.project_id !== "all") && (
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset filters"
              className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Export Excel Button */}
          <ExportExcelButton onClick={handleExportSummaryExcel} className="h-9" />

          {/* Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-amber-400 px-3.5 text-xs font-semibold text-slate-900 shadow-xs transition-colors hover:bg-amber-500 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </form>
      </div>

      {/* Main Account Summary Report Container */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-xs overflow-hidden">
        {/* Report Banner Title */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
          <h2 className="text-xs sm:text-sm font-bold tracking-wide text-slate-700 uppercase">
            Account Summary Report
          </h2>
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
            <span>
              Range:{" "}
              {appliedFilters.from || appliedFilters.to
                ? `${appliedFilters.from || "Start"} to ${appliedFilters.to || "Present"}`
                : "All Recorded Periods"}
            </span>
            <span>•</span>
            <span>{summaryData.billingSummary.totalProjectQty} Projects</span>
            <span>•</span>
            <span>{summaryData.billingSummary.totalInvoiceQty} Bills</span>
          </div>
        </div>

        {/* 1. PROJECT BILLING & INVOICING (Top 3-col x 2-row summary) */}
        <SummarySection
          title="Project Billing & Invoicing"
          isOpen={openSections.billing}
          onToggle={() => toggleSection("billing")}
        >
          <div className="grid grid-cols-1 gap-x-10 gap-y-3 md:grid-cols-3">
            <MetricRow
              label="Total Billing Amount"
              value={formatAmount2(summaryData.billingSummary.totalBillingAmount)}
            />
            <MetricRow
              label="Total Workforce Qty"
              value={summaryData.billingSummary.totalWorkforceQty}
            />
            <MetricRow
              label="Total Invoice Qty"
              value={summaryData.billingSummary.totalInvoiceQty}
            />
            <MetricRow
              label="Total Net Receivable"
              value={formatAmount2(summaryData.billingSummary.totalNetReceivable)}
            />
            <MetricRow
              label="Total Gross Billing"
              value={formatAmount2(summaryData.billingSummary.totalGrossAmount)}
            />
            <MetricRow
              label="Total Project Qty"
              value={summaryData.billingSummary.totalProjectQty}
            />
          </div>
        </SummarySection>

        {/* 2. PAYROLL DISBURSEMENT */}
        <SummarySection
          title="Payroll Disbursement"
          isOpen={openSections.payroll}
          onToggle={() => toggleSection("payroll")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1 max-w-md">
              <MetricRow
                label="Paid / Bank Disbursed Amount"
                value={formatAmount2(summaryData.payrollDisbursement.paidAmount)}
              />
              <MetricRow
                label="Pending / Hold Amount"
                value={formatAmount2(
                  summaryData.payrollDisbursement.pendingAmount +
                    summaryData.payrollDisbursement.onHoldAmount
                )}
              />
              <MetricRow
                label="Cash / Cheque Disbursed"
                value={formatAmount2(
                  summaryData.payrollDisbursement.cashAmount +
                    summaryData.payrollDisbursement.chequeAmount
                )}
              />
              <MetricRow
                label="Total Disbursement Amount"
                value={formatAmount2(summaryData.payrollDisbursement.totalDisbursementAmount)}
              />
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={payrollChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 3. RECEIVABLES & PROFITABILITY */}
        <SummarySection
          title="Receivables & Profitability"
          isOpen={openSections.receivables}
          onToggle={() => toggleSection("receivables")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1 max-w-md">
              <MetricRow
                label="Total Net Receivable"
                value={formatAmount2(summaryData.receivablesAndCollection.totalNetReceivable)}
              />
              <MetricRow
                label="Total Project Expenditure"
                value={formatAmount2(summaryData.receivablesAndCollection.totalExpenditure)}
              />
              <MetricRow
                label="Total Net Profit"
                value={formatAmount2(summaryData.receivablesAndCollection.totalNetProfit)}
              />
              <MetricRow
                label="Active Projects Qty"
                value={summaryData.receivablesAndCollection.activeProjectsCount}
              />
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={receivablesChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 4. DEDUCTIONS & ON-HOLD */}
        <SummarySection
          title="Deductions & On-Hold Amount"
          isOpen={openSections.deductions}
          onToggle={() => toggleSection("deductions")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1 max-w-md">
              <MetricRow
                label="Total TDS Deducted"
                value={formatAmount2(summaryData.deductionsAndHold.totalTdsAmount)}
              />
              <MetricRow
                label="Total Billing Deductions"
                value={formatAmount2(summaryData.deductionsAndHold.totalBillingDeductions)}
              />
              <MetricRow
                label="Total Payroll Deductions"
                value={formatAmount2(summaryData.deductionsAndHold.totalPayrollDeductions)}
              />
              <MetricRow
                label="On-Hold Payouts Qty"
                value={summaryData.deductionsAndHold.onHoldQty}
              />
              <MetricRow
                label="Inactive / Exited Staff Qty"
                value={summaryData.deductionsAndHold.inactiveStaffQty}
              />
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={deductionsChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 5. TAX & GST BREAKDOWN */}
        <SummarySection
          title="Tax & GST Amount"
          isOpen={openSections.tax}
          onToggle={() => toggleSection("tax")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1 max-w-md">
              <MetricRow
                label="Total IGST (18%)"
                value={formatAmount2(summaryData.taxBreakdown.totalIgst)}
              />
              <MetricRow
                label="Total CGST (9%)"
                value={formatAmount2(summaryData.taxBreakdown.totalCgst)}
              />
              <MetricRow
                label="Total SGST (9%)"
                value={formatAmount2(summaryData.taxBreakdown.totalSgst)}
              />
              <MetricRow
                label="Total GST Amount"
                value={formatAmount2(summaryData.taxBreakdown.totalTaxAmount)}
              />
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={taxChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 6. CATEGORY / WORK TYPE WISE EMPLOYEE SALARY */}
        <SummarySection
          title="Work Type Wise Employee Salary"
          isOpen={openSections.workTypeSalary}
          onToggle={() => toggleSection("workTypeSalary")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-700">
                      <th className="py-2 text-left font-bold uppercase tracking-wide">Work Type</th>
                      <th className="py-2 text-center font-bold uppercase tracking-wide">Qty</th>
                      <th className="py-2 text-right font-bold uppercase tracking-wide">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summaryData.workTypeSalary.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-4 text-center text-slate-400">
                          No employee or project salary records in selected range
                        </td>
                      </tr>
                    ) : (
                      summaryData.workTypeSalary.map((row) => (
                        <tr key={row.workType}>
                          <td className="py-2 font-medium uppercase text-slate-600">
                            {row.workType}
                          </td>
                          <td className="py-2 text-center tabular-nums text-slate-600">{row.qty}</td>
                          <td className="py-2 text-right tabular-nums text-slate-600">
                            {formatAmount2(row.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={workTypeChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 7. EXPENSE WISE SUM */}
        <SummarySection
          title="Expense Wise Sum"
          isOpen={openSections.expenseWise}
          onToggle={() => toggleSection("expenseWise")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-700">
                      <th className="py-2 text-left font-bold uppercase tracking-wide">Expense Name</th>
                      <th className="py-2 text-right font-bold uppercase tracking-wide">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summaryData.expenseWiseSum.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-4 text-center text-slate-400">
                          No expense items recorded in selected range
                        </td>
                      </tr>
                    ) : (
                      summaryData.expenseWiseSum.map((exp) => (
                        <tr key={exp.name}>
                          <td className="py-2 font-medium uppercase text-slate-600">{exp.name}</td>
                          <td className="py-2 text-right tabular-nums text-slate-600">
                            {formatAmount2(exp.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={expenseChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 8. GRAND AMOUNT */}
        <SummarySection
          title="Grand Amount"
          isOpen={openSections.grandRevenue}
          onToggle={() => toggleSection("grandRevenue")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1 max-w-md">
              <MetricRow
                label="Grand Base Billing Amount"
                value={formatAmount2(summaryData.grandRevenue.grandBaseBilling)}
              />
              <MetricRow
                label="Grand GST Tax Amount"
                value={formatAmount2(summaryData.grandRevenue.grandGstAmount)}
              />
              <MetricRow
                label="Grand Net Receivable"
                value={formatAmount2(summaryData.grandRevenue.grandNetReceivable)}
              />
              <MetricRow
                label="Grand Gross Amount"
                value={formatAmount2(summaryData.grandRevenue.grandTotalAmount)}
              />
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={grandRevenueChartItems} />
            </div>
          </div>
        </SummarySection>

        {/* 9. GRAND EXPENSE AMOUNT */}
        <SummarySection
          title="Grand Expense Amount"
          isOpen={openSections.grandExpense}
          onToggle={() => toggleSection("grandExpense")}
        >
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-1 max-w-md">
              <MetricRow
                label="Grand Salary Amount"
                value={formatAmount2(summaryData.grandExpenses.grandSalaryAmount)}
              />
              <MetricRow
                label="Grand Statutory (EPF / ESIC / PT / LEF)"
                value={formatAmount2(summaryData.grandExpenses.grandStatutoryAmount)}
              />
              <MetricRow
                label="Grand Site Maintenance"
                value={formatAmount2(summaryData.grandExpenses.grandSiteMaintenance)}
              />
              <MetricRow
                label="Grand Other Expenses"
                value={formatAmount2(summaryData.grandExpenses.grandOtherExpenses)}
              />
              <MetricRow
                label="Grand Total Expense"
                value={formatAmount2(summaryData.grandExpenses.grandTotalExpense)}
              />
            </div>
            <div className="lg:col-span-7">
              <SummaryPieCard items={grandExpenseChartItems} />
            </div>
          </div>
        </SummarySection>
      </div>

      {/* Bottom Right Print Button */}
      <div className="flex justify-end print:hidden">
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-amber-400 px-4 text-xs font-semibold text-slate-900 shadow-xs transition-colors hover:bg-amber-500 cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print</span>
        </button>
      </div>
    </div>
  );
}
