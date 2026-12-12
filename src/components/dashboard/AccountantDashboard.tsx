import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Wallet,
  Clock,
  CheckCircle2,
  DollarSign,
  AlertCircle,
  FileSpreadsheet,
  Plus,
  ArrowRight,
  Receipt,
  Sparkles,
  TrendingUp,
  Building2,
  Briefcase,
} from "lucide-react";
import { motion } from "framer-motion";
import { dashboardApi } from "@/lib/api-client";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { LoadingState } from "@/components/shared/LoadingState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { INR } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { containerVariants, itemVariants } from "@/lib/animations";
import { getMonthlyPnL, getClients, getProjects } from "@/lib/client-project-pnl-store";

export function AccountantDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["accountant-dashboard-stats"],
    queryFn: async () => {
      try {
        const res = await dashboardApi.getStats();
        const backendData = res?.data || {};
        const pnlRecords = backendData.pnlRecords || [];
        const pendingPayrolls = backendData.pendingPayrolls || [];
        const pendingPayments = backendData.pendingPayments || [];
        const counts = backendData.counts || {};

        const totalBilled = counts.totalBilled || pnlRecords.reduce((acc: number, r: any) => acc + (Number(r.bill_amount) || 0), 0);
        const totalProfit = counts.totalProfit || pnlRecords.reduce((acc: number, r: any) => acc + (Number(r.profit_after_all_expenses) || 0), 0);

        return {
          totalPayrolls: pendingPayrolls.length,
          awaitingApproval: pendingPayrolls.length,
          approvedPayrollsCount: 0,
          totalPaidAmount: 0,
          totalPendingAmount: counts.pendingPaymentSum || 0,
          totalOnHoldAmount: 0,
          activeClientsCount: counts.totalVendors || 0,
          projectsCount: counts.totalVendors || 0,
          totalBilled,
          totalProfit,
          pnlRecords: pnlRecords.slice(0, 3),
          recentPayments: [],
          pendingApprovals: pendingPayrolls,
        };
      } catch (err) {
        console.warn("Failed to load accountant stats", err);
        return {
          totalPayrolls: 0,
          awaitingApproval: 0,
          approvedPayrollsCount: 0,
          totalPaidAmount: 0,
          totalPendingAmount: 0,
          totalOnHoldAmount: 0,
          activeClientsCount: 0,
          projectsCount: 0,
          totalBilled: 0,
          totalProfit: 0,
          pnlRecords: [],
          recentPayments: [],
          pendingApprovals: [],
        };
      }
    },
  });

  if (isLoading) {
    return <LoadingState message="Loading financial and payroll summaries..." />;
  }

  const stats = data || {
    totalPayrolls: 0,
    awaitingApproval: 0,
    approvedPayrollsCount: 0,
    totalPaidAmount: 0,
    totalPendingAmount: 0,
    totalOnHoldAmount: 0,
    activeClientsCount: 0,
    projectsCount: 0,
    totalBilled: 0,
    totalProfit: 0,
    pnlRecords: [],
    recentPayments: [],
    pendingApprovals: [],
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Finance & Profitability Dashboard"
        description="Client billing, monthly profit & loss registers, workforce disbursement, and statutory remittance."
        badge="Accountant Portal"
      />

      {/* KPI Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Billed Client Revenue"
          value={INR.format(stats.totalBilled)}
          description="Invoiced to principal clients"
          icon={TrendingUp}
          variant="emerald"
        />
        <StatCard
          title="Net Profit After Expenses"
          value={INR.format(stats.totalProfit)}
          description="Surplus after all wages & bills"
          icon={DollarSign}
          variant="emerald"
        />
        <StatCard
          title="Total Disbursed"
          value={INR.format(stats.totalPaidAmount)}
          description="Processed salary payouts"
          icon={CheckCircle2}
          variant="blue"
        />
        <StatCard
          title="Active Projects"
          value={stats.projectsCount}
          description={`Across ${stats.activeClientsCount} principal clients`}
          icon={Briefcase}
          variant="violet"
        />
      </motion.div>

      {/* Quick Actions Panel */}
      <motion.div variants={itemVariants}>
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/70 via-orange-50/50 to-slate-50/80 p-5 shadow-xs backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-600" />
                Accountant Financial & Billing Quick Actions
              </h3>
              <p className="text-xs text-slate-500">Fast access to monthly profit &amp; loss registers, client invoices, and payrolls</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-xs shadow-md shadow-emerald-500/20 hover:from-emerald-700 hover:to-teal-700 cursor-pointer">
                <Link to="/payments">
                  <TrendingUp className="mr-1.5 h-3.5 w-3.5" /> Client Billing & P&L
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/vendors">
                  <Building2 className="mr-1.5 h-3.5 w-3.5 text-blue-600" /> Clients & Projects
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/payroll">
                  <Wallet className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Generate Payroll
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/reports">
                  <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5 text-amber-600" /> Finance Reports
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Details Grids */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Monthly Profit & Loss Recent Invoices */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                Monthly Client Billing & Net Profit
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Invoiced revenue minus distributed wages, statutory dues &amp; site costs
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50">
              <Link to="/payments">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {stats.pnlRecords.length > 0 ? (
              stats.pnlRecords.map((r: any) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50/30 p-3.5 text-xs transition-all hover:bg-emerald-50/60"
                >
                  <div>
                    <p className="font-bold text-slate-900">{r.client_name}</p>
                    <p className="text-[11px] text-slate-500">
                      Bill: <span className="font-mono font-medium text-slate-700">{r.bill_no}</span> • {r.month}
                    </p>
                    {r.project_name && (
                      <p className="text-[10px] text-indigo-600 font-medium">{r.project_name}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-emerald-800">
                      Profit: {INR.format(r.profit_after_all_expenses)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Billed: {INR.format(r.bill_amount)} ({r.profit_margin_pct}%)
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                No billing statements recorded yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Disbursed Payments */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-blue-600" />
                Recent Workforce Wage Disbursements
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Bank transfers and payment reference logs to deployed workforce
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Link to="/payments">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {stats.recentPayments.length > 0 ? (
              stats.recentPayments.map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900">{item.employees?.full_name}</p>
                    <p className="text-[11px] text-slate-500">
                      Ref: <span className="font-mono text-slate-600">{item.payment_reference || "Direct NEFT/IMPS"}</span> • {item.payment_date || "Completed"}
                    </p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="font-extrabold text-slate-900">{INR.format(item.net_salary)}</p>
                    <StatusBadge status="paid" className="text-[10px] py-0" />
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                No recorded payments in this cycle yet.
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
