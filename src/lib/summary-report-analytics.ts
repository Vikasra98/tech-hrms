import type { ClientMaster, ClientProject, MonthlyProfitLoss } from "./client-project-pnl-store";

export interface SummaryWorkTypeRow {
  workType: string;
  qty: number;
  amount: number;
}

export interface SummaryExpenseRow {
  name: string;
  amount: number;
}

export interface AccountSummaryReportData {
  filters: {
    from: string | null;
    to: string | null;
    client_id: string;
    project_id: string;
  };
  clients: Array<{ id: string; name: string; code: string }>;
  projects: Array<{
    id: string;
    name: string;
    code: string;
    client_id: string;
    status: string;
    billing_rate?: number;
  }>;
  billingSummary: {
    totalBillingAmount: number;
    totalGrossAmount: number;
    totalNetReceivable: number;
    totalProfitAmount: number;
    totalWorkforceQty: number;
    activeWorkforceQty: number;
    totalInvoiceQty: number;
    totalProjectQty: number;
  };
  payrollDisbursement: {
    paidAmount: number;
    pendingAmount: number;
    onHoldAmount: number;
    bankTransferAmount: number;
    cashAmount: number;
    chequeAmount: number;
    totalDisbursementAmount: number;
  };
  receivablesAndCollection: {
    totalNetReceivable: number;
    totalExpenditure: number;
    totalNetProfit: number;
    activeProjectsCount: number;
  };
  deductionsAndHold: {
    totalTdsAmount: number;
    totalBillingDeductions: number;
    totalPayrollDeductions: number;
    onHoldQty: number;
    inactiveStaffQty: number;
  };
  taxBreakdown: {
    totalIgst: number;
    totalCgst: number;
    totalSgst: number;
    totalTaxAmount: number;
  };
  workTypeSalary: SummaryWorkTypeRow[];
  expenseWiseSum: SummaryExpenseRow[];
  grandRevenue: {
    grandBaseBilling: number;
    grandGstAmount: number;
    grandNetReceivable: number;
    grandTotalAmount: number;
  };
  grandExpenses: {
    grandSalaryAmount: number;
    grandStatutoryAmount: number;
    grandSiteMaintenance: number;
    grandOtherExpenses: number;
    grandTotalExpense: number;
  };
}

export interface PieSliceItem {
  name: string;
  value: number;
  color: string;
}

export const SUMMARY_CHART_COLORS = [
  "#0088FE", // Blue
  "#00C49F", // Teal / Emerald
  "#FFBB28", // Amber / Gold
  "#FF8042", // Coral / Orange
  "#6366F1", // Indigo
  "#EC4899", // Pink
  "#14B8A6", // Cyan-Teal
] as const;

export function getSummaryChartColor(index: number): string {
  return SUMMARY_CHART_COLORS[index % SUMMARY_CHART_COLORS.length] ?? "#0088FE";
}

const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Format numeric amount cleanly to 2 decimal places (matching the summary report table layout).
 */
export function formatAmount2(value: number | undefined | null): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0.00";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Safely compute percentage share string without ever producing NaN%.
 */
export function formatSharePct(value: number, total: number): string {
  const v = Number(value);
  const t = Number(total);
  if (!Number.isFinite(v) || !Number.isFinite(t) || t <= 0) {
    return "0.00%";
  }
  const pct = (v / t) * 100;
  return `${pct.toFixed(2)}%`;
}

/**
 * Compute AccountSummaryReportData client-side from local P&L, Clients, Projects, Employees & Payroll data
 * (used as an offline/demo fallback or when backend returns partial records).
 */
export function buildSummaryReportFromLocal(params: {
  from?: string | undefined;
  to?: string | undefined;
  clientId?: string | undefined;
  projectId?: string | undefined;
  clients: ClientMaster[];
  projects: ClientProject[];
  pnlRecords: MonthlyProfitLoss[];
  employees?: any[] | undefined;
  payrollItems?: any[] | undefined;
}): AccountSummaryReportData {
  const {
    from,
    to,
    clientId = "all",
    projectId = "all",
    clients,
    projects,
    pnlRecords,
    employees = [],
    payrollItems = [],
  } = params;

  const filteredProjects = projects.filter((p) => {
    if (clientId !== "all" && p.client_id !== clientId) return false;
    if (projectId !== "all" && p.id !== projectId) return false;
    return true;
  });

  const filteredPnL = pnlRecords.filter((r) => {
    if (clientId !== "all" && r.client_id !== clientId) return false;
    if (projectId !== "all" && r.project_id !== projectId) return false;
    const d = (r.bill_date || r.month || "").slice(0, 10);
    if (from && d && d < from) return false;
    if (to && d && d > to) return false;
    return true;
  });

  const filteredEmployees = employees.filter((e) => {
    const empClient = e.client_id || e.vendor_id;
    if (clientId !== "all" && empClient !== clientId) return false;
    if (projectId !== "all" && e.project_id !== projectId) return false;
    return true;
  });

  const filteredPayrollItems = payrollItems.filter((item) => {
    const itemClient = item.client_id || item.payroll?.client_id;
    if (clientId !== "all" && itemClient && itemClient !== clientId) return false;
    if (projectId !== "all" && item.employee?.project_id && item.employee.project_id !== projectId) {
      return false;
    }
    return true;
  });

  let totalBillingAmount = 0;
  let totalIgst = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalGrossAmount = 0;
  let totalBillingTds = 0;
  let totalBillingDeductions = 0;
  let totalNetReceivable = 0;
  let totalPnLSalary = 0;
  let totalEpf = 0;
  let totalEsic = 0;
  let totalPt = 0;
  let totalLef = 0;
  let totalSiteMaintenance = 0;
  let totalOtherExpenses = 0;
  let totalProfitAmount = 0;

  for (const r of filteredPnL) {
    totalBillingAmount += Number(r.bill_amount) || 0;
    totalIgst += Number(r.igst) || 0;
    totalCgst += Number(r.cgst) || 0;
    totalSgst += Number(r.sgst) || 0;
    totalGrossAmount += Number(r.total_bill) || 0;
    totalBillingTds += Number(r.tds) || 0;
    totalBillingDeductions += Number(r.deductions) || 0;
    totalNetReceivable += Number(r.net_receivable) || 0;
    totalPnLSalary += Number(r.salary) || 0;
    totalEpf += Number(r.epf) || 0;
    totalEsic += Number(r.esic) || 0;
    totalPt += Number(r.pt) || 0;
    totalLef += Number(r.lef) || 0;
    totalSiteMaintenance += Number(r.site_maintenance) || 0;
    totalOtherExpenses += Number(r.other_expenses) || 0;
    totalProfitAmount += Number(r.profit_after_all_expenses) || 0;
  }

  const totalStatutory = totalEpf + totalEsic + totalPt + totalLef;
  const totalExpenditure = totalPnLSalary + totalStatutory + totalSiteMaintenance + totalOtherExpenses;
  const totalTaxAmount = totalIgst + totalCgst + totalSgst;

  let paidAmount = 0;
  let pendingAmount = 0;
  let onHoldAmount = 0;
  let bankTransferAmount = 0;
  let cashAmount = 0;
  let chequeAmount = 0;
  let payrollTds = 0;
  let payrollTotalDeductions = 0;
  let onHoldQty = 0;

  for (const item of filteredPayrollItems) {
    const net = Number(item.net_salary) || 0;
    payrollTds += Number(item.tds) || 0;
    payrollTotalDeductions += Number(item.total_deductions) || 0;
    if (item.payment_status === "paid") paidAmount += net;
    else if (item.payment_status === "on_hold") {
      onHoldAmount += net;
      onHoldQty += 1;
    } else {
      pendingAmount += net;
    }

    if (item.payment_mode === "cash") cashAmount += net;
    else if (item.payment_mode === "cheque") chequeAmount += net;
    else if (item.payment_mode === "bank_transfer" || item.payment_status === "paid") {
      bankTransferAmount += net;
    }
  }

  const hasPayrollRows = filteredPayrollItems.length > 0;
  const effectivePaid = hasPayrollRows ? paidAmount : totalPnLSalary;
  const effectiveTotalDisbursement = hasPayrollRows
    ? paidAmount + pendingAmount + onHoldAmount
    : totalPnLSalary;

  const workTypeMap = new Map<string, SummaryWorkTypeRow>();
  if (filteredEmployees.length > 0) {
    for (const emp of filteredEmployees) {
      const label = String(
        emp.category_as_per_billing || emp.designation || emp.department || "General Staff"
      ).trim();
      const wage = Number(emp.fixed_wages) || Number(emp.take_home_salary) || 0;
      const existing = workTypeMap.get(label) || { workType: label, qty: 0, amount: 0 };
      existing.qty += 1;
      existing.amount = round2(existing.amount + wage);
      workTypeMap.set(label, existing);
    }
  } else if (filteredProjects.length > 0 && totalPnLSalary > 0) {
    // Derive project-wise salary distribution when individual employee rows are not loaded
    const perProject = round2(totalPnLSalary / filteredProjects.length);
    for (const prj of filteredProjects) {
      workTypeMap.set(prj.name, {
        workType: prj.name,
        qty: 1,
        amount: perProject,
      });
    }
  }

  const workTypeSalary = Array.from(workTypeMap.values()).sort((a, b) => b.amount - a.amount);

  const expenseWiseSum: SummaryExpenseRow[] = [
    { name: "EMPLOYEE SALARY", amount: round2(totalPnLSalary) },
    { name: "EPF CONTRIBUTION", amount: round2(totalEpf) },
    { name: "ESIC CONTRIBUTION", amount: round2(totalEsic) },
    { name: "PROFESSIONAL TAX (PT)", amount: round2(totalPt) },
    { name: "LABOUR WELFARE FUND (LEF)", amount: round2(totalLef) },
    { name: "SITE MAINTENANCE", amount: round2(totalSiteMaintenance) },
    { name: "OTHER EXPENSES", amount: round2(totalOtherExpenses) },
  ].filter((e) => e.amount > 0);

  return {
    filters: {
      from: from || null,
      to: to || null,
      client_id: clientId,
      project_id: projectId,
    },
    clients: clients.map((c) => ({ id: c.id, name: c.name, code: c.code })),
    projects: filteredProjects.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      client_id: p.client_id,
      status: p.status,
      billing_rate: Number(p.billing_rate) || 0,
    })),
    billingSummary: {
      totalBillingAmount: round2(totalBillingAmount),
      totalGrossAmount: round2(totalGrossAmount),
      totalNetReceivable: round2(totalNetReceivable),
      totalProfitAmount: round2(totalProfitAmount),
      totalWorkforceQty: filteredEmployees.length || filteredProjects.length,
      activeWorkforceQty:
        filteredEmployees.filter((e) => e.status === "active").length ||
        filteredProjects.filter((p) => p.status === "active").length,
      totalInvoiceQty: filteredPnL.length,
      totalProjectQty: filteredProjects.length,
    },
    payrollDisbursement: {
      paidAmount: round2(effectivePaid),
      pendingAmount: round2(pendingAmount),
      onHoldAmount: round2(onHoldAmount),
      bankTransferAmount: round2(hasPayrollRows ? bankTransferAmount : totalPnLSalary),
      cashAmount: round2(cashAmount),
      chequeAmount: round2(chequeAmount),
      totalDisbursementAmount: round2(effectiveTotalDisbursement),
    },
    receivablesAndCollection: {
      totalNetReceivable: round2(totalNetReceivable),
      totalExpenditure: round2(totalExpenditure),
      totalNetProfit: round2(totalProfitAmount),
      activeProjectsCount: filteredProjects.filter((p) => p.status === "active").length,
    },
    deductionsAndHold: {
      totalTdsAmount: round2(totalBillingTds + payrollTds),
      totalBillingDeductions: round2(totalBillingDeductions),
      totalPayrollDeductions: round2(payrollTotalDeductions),
      onHoldQty,
      inactiveStaffQty: filteredEmployees.filter((e) => e.status !== "active").length,
    },
    taxBreakdown: {
      totalIgst: round2(totalIgst),
      totalCgst: round2(totalCgst),
      totalSgst: round2(totalSgst),
      totalTaxAmount: round2(totalTaxAmount),
    },
    workTypeSalary,
    expenseWiseSum,
    grandRevenue: {
      grandBaseBilling: round2(totalBillingAmount),
      grandGstAmount: round2(totalTaxAmount),
      grandNetReceivable: round2(totalNetReceivable),
      grandTotalAmount: round2(totalGrossAmount),
    },
    grandExpenses: {
      grandSalaryAmount: round2(totalPnLSalary),
      grandStatutoryAmount: round2(totalStatutory),
      grandSiteMaintenance: round2(totalSiteMaintenance),
      grandOtherExpenses: round2(totalOtherExpenses),
      grandTotalExpense: round2(totalExpenditure),
    },
  };
}
