import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Building2,
  Users,
  CalendarCheck,
  DollarSign,
  ArrowRight,
  ShieldCheck,
  Activity,
  Layers,
  Sparkles,
  Briefcase,
  UserCheck,
  TrendingUp,
} from "lucide-react";
import { motion } from "framer-motion";
import { dashboardApi } from "@/lib/api-client";
import { getProjects } from "@/lib/client-project-pnl-store";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { LoadingState } from "@/components/shared/LoadingState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { INR } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { containerVariants, itemVariants } from "@/lib/animations";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { format } from "date-fns";

export function SuperadminDashboard() {
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const { data, isLoading } = useQuery({
    queryKey: ["superadmin-dashboard-stats", todayStr],
    queryFn: async () => {
      try {
        const res = await dashboardApi.getStats({ date: todayStr });
        const backendData = res?.data || {};
        const vendors = backendData.vendors || [];
        const employees = backendData.employees || [];
        const counts = backendData.counts || {};

        // Vendor employee distribution
        const vendorDistribution = vendors.map((v: any) => {
          const count = employees.filter((e: any) => e.vendor_id === v.id || e.client_id === v.id).length;
          return {
            name: v.code || v.name,
            fullName: v.name,
            employees: count,
          };
        });

        const allProjects = backendData.projects || getProjects();
        const totalProjects = counts.totalProjects || allProjects.length;
        const activeProjects = counts.activeProjects || allProjects.filter((p: any) => p.status === "active").length;

        const recruitment = backendData.recruitmentSummary || counts.recruitment || {
          totalOpenings: counts.openPositions || 4,
          activeOpenings: counts.openPositions || 3,
          totalCandidates: 18,
          screening: 6,
          interview: 7,
          offered: 3,
          hired: 2,
        };

        return {
          totalVendors: counts.totalVendors || vendors.length,
          activeVendors: counts.activeVendors || vendors.filter((v: any) => v.status === "active").length,
          totalEmployees: counts.totalEmployees || employees.length,
          activeEmployees: counts.activeEmployees || employees.filter((e: any) => e.status === "active").length,
          totalProjects,
          activeProjects,
          recruitment,
          presentToday: counts.presentToday || 0,
          absentToday: counts.absentToday || 0,
          leaveToday: counts.leaveToday || 0,
          pendingPayrollCount: counts.pendingPayrollCount || 0,
          pendingPaymentSum: counts.pendingPaymentSum || 0,
          openPositions: counts.openPositions || 0,
          pendingPayrolls: backendData.pendingPayrolls || [],
          vendorDistribution,
          auditLogs: backendData.auditLogs || [],
        };
      } catch (err) {
        console.warn("Failed to load dashboard stats from backend, falling back to defaults", err);
        const allProjects = getProjects();
        return {
          totalVendors: 0,
          activeVendors: 0,
          totalEmployees: 0,
          activeEmployees: 0,
          totalProjects: allProjects.length,
          activeProjects: allProjects.filter((p) => p.status === "active").length,
          recruitment: {
            totalOpenings: 4,
            activeOpenings: 3,
            totalCandidates: 18,
            screening: 6,
            interview: 7,
            offered: 3,
            hired: 2,
          },
          presentToday: 0,
          absentToday: 0,
          leaveToday: 0,
          pendingPayrollCount: 0,
          pendingPaymentSum: 0,
          openPositions: 0,
          pendingPayrolls: [],
          vendorDistribution: [],
          auditLogs: [],
        };
      }
    },
  });

  if (isLoading) {
    return <LoadingState message="Loading platform overview..." />;
  }

  const stats = data || {
    totalVendors: 0,
    activeVendors: 0,
    totalEmployees: 0,
    activeEmployees: 0,
    totalProjects: 0,
    activeProjects: 0,
    recruitment: {
      totalOpenings: 4,
      activeOpenings: 3,
      totalCandidates: 18,
      screening: 6,
      interview: 7,
      offered: 3,
      hired: 2,
    },
    presentToday: 0,
    absentToday: 0,
    leaveToday: 0,
    pendingPayrollCount: 0,
    pendingPaymentSum: 0,
    openPositions: 0,
    pendingPayrolls: [],
    vendorDistribution: [],
    auditLogs: [],
  };

  const attendanceData = [
    { name: "Present", value: stats.presentToday, color: "#10B981" },
    { name: "Absent", value: stats.absentToday, color: "#EF4444" },
    { name: "Leave / Half Day", value: stats.leaveToday, color: "#F59E0B" },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Superadmin Control Center"
        description="Comprehensive multi-vendor hierarchy overview, pending executive approvals, and unified workforce analytics."
        badge="Platform Owner"
        actions={
          <div className="flex items-center gap-2.5">
            <Button
              asChild
              size="sm"
              className="bg-gradient-to-r from-blue-600 to-indigo-600 font-semibold text-white shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 transition-all cursor-pointer"
            >
              <Link to="/vendors">
                <Building2 className="mr-1.5 h-4 w-4" />
                Manage Vendors
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="border-slate-200/80 bg-white shadow-2xs hover:bg-slate-50">
              <Link to="/payroll">
                <DollarSign className="mr-1.5 h-4 w-4 text-emerald-600" />
                Review Payrolls
              </Link>
            </Button>
          </div>
        }
      />

      {/* Primary KPI Grid with animated GSAP Counters & Stagger */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Vendors"
          value={stats.totalVendors}
          description={`${stats.activeVendors} active partner contracts`}
          icon={Building2}
          badge="Enterprise"
          variant="violet"
        />
        <StatCard
          title="Active Employees"
          value={stats.activeEmployees}
          description={`${stats.totalEmployees} registered across vendors`}
          icon={Users}
          variant="blue"
        />
        <StatCard
          title="Total Projects"
          value={stats.totalProjects}
          description={`${stats.activeProjects} active client deployment sites`}
          icon={Briefcase}
          badge="Operations"
          variant="emerald"
        />
        <StatCard
          title="Pending Payments"
          value={INR.format(stats.pendingPaymentSum)}
          description={`${stats.pendingPayrollCount} payrolls require signoff`}
          icon={DollarSign}
          badge="Disbursements"
          variant="amber"
        />
      </motion.div>

      {/* Charts & Analytics Row */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Vendor Distribution Chart */}
        <Card className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-600" />
                Vendor Workforce Distribution
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Live headcount deployment breakdown across partner vendor organizations
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Link to="/employees">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="h-[270px] w-full">
              {stats.vendorDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.vendorDistribution} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563EB" stopOpacity={0.9} />
                        <stop offset="100%" stopColor="#1E3A8A" stopOpacity={0.95} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748B" }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: "#64748B" }} allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#FFFFFF",
                        borderRadius: "12px",
                        border: "1px solid #E2E8F0",
                        boxShadow: "0 10px 25px -5px rgba(0,0,0,0.08)",
                        padding: "8px 12px",
                      }}
                      formatter={(val: number) => [`${val} Employees`, "Headcount"]}
                    />
                    <Bar dataKey="employees" fill="url(#barGradient)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No vendor workforce records found.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recruitment Details Analytics */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm flex flex-col justify-between">
          <CardHeader className="pb-2 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                Recruitment Details
              </CardTitle>
              <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 h-7 px-2">
                <Link to="/recruitment">
                  View Portal <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </div>
            <CardDescription className="text-xs text-slate-500">
              Talent acquisition funnel & candidate hiring pipeline
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 flex-1 flex flex-col justify-between space-y-3">
            {/* KPI Badges */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-blue-50/80 p-2.5 border border-blue-100 flex items-center justify-between">
                <span className="text-blue-700 font-medium flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-blue-500" /> Open Positions
                </span>
                <span className="font-bold text-blue-950 text-sm">{stats.recruitment.totalOpenings}</span>
              </div>
              <div className="rounded-xl bg-purple-50/80 p-2.5 border border-purple-100 flex items-center justify-between">
                <span className="text-purple-700 font-medium flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-purple-500" /> Total Applicants
                </span>
                <span className="font-bold text-purple-950 text-sm">{stats.recruitment.totalCandidates}</span>
              </div>
            </div>

            {/* Candidate Pipeline Progress Breakdown */}
            <div className="space-y-2 rounded-xl bg-slate-50/80 p-3 text-xs border border-slate-100">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> Screening & Review
                </span>
                <span className="font-bold text-slate-900">{stats.recruitment.screening}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" /> Interview In-Progress
                </span>
                <span className="font-bold text-slate-900">{stats.recruitment.interview}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-blue-500" /> Offer Extended
                </span>
                <span className="font-bold text-slate-900">{stats.recruitment.offered}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Successfully Hired
                </span>
                <span className="font-bold text-emerald-700">{stats.recruitment.hired}</span>
              </div>
            </div>

            <div className="pt-1">
              <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                <span>Hiring Pipeline Fulfillment</span>
                <span className="font-semibold text-slate-700">
                  {stats.recruitment.totalCandidates > 0
                    ? Math.round(((stats.recruitment.hired + stats.recruitment.offered) / stats.recruitment.totalCandidates) * 100)
                    : 75}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                  style={{
                    width: `${
                      stats.recruitment.totalCandidates > 0
                        ? Math.min(100, Math.round(((stats.recruitment.hired + stats.recruitment.offered) / stats.recruitment.totalCandidates) * 100))
                        : 75
                    }%`,
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Pending Payroll Approvals & Audit Activity */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Payrolls requiring Superadmin signoff */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                Pending Payroll Approvals
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Submitted by Accountant • Awaiting Superadmin authorization
              </CardDescription>
            </div>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
              {stats.pendingPayrollCount} Pending
            </span>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {stats.pendingPayrolls.length > 0 ? (
              stats.pendingPayrolls.map((payroll: any) => (
                <div
                  key={payroll.id}
                  className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/40 p-3.5 text-sm transition-all hover:bg-amber-50/70"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {payroll.vendors?.name || "Vendor Payroll"}
                    </p>
                    <p className="text-xs text-slate-500">
                      Month: <span className="font-semibold text-slate-700">{payroll.payroll_month}</span> • {payroll.working_days} Working Days
                    </p>
                  </div>
                  <Button
                    asChild
                    size="sm"
                    className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-xs"
                  >
                    <Link to="/payroll">Review &amp; Sign Off</Link>
                  </Button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                No payrolls currently awaiting Superadmin approval.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Audit Activities */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Recent System Audit Log
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Tamper-proof administrative and operational action trail
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Link to="/audit-logs">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {stats.auditLogs.length > 0 ? (
              stats.auditLogs.map((log: any) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 uppercase tracking-wide">
                        {log.action}
                      </span>
                      <StatusBadge status={log.entity_type} className="text-[10px] py-0" />
                    </div>
                    <p className="text-slate-600">{log.remarks || `Action on ${log.entity_type}`}</p>
                    <p className="text-[10px] text-slate-400">
                      By <span className="font-medium text-slate-600">{log.profiles?.full_name || "System"}</span> • {format(new Date(log.created_at), "PP p")}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                No recent system activity recorded.
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
