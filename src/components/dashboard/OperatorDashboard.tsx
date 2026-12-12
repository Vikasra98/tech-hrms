import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  CalendarOff,
  UserCheck,
  Building2,
  Upload,
  Plus,
  Clock,
  ArrowRight,
  ShieldCheck,
  Users,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { dashboardApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { StatCard } from "@/components/shared/StatCard";
import { LoadingState } from "@/components/shared/LoadingState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { containerVariants, itemVariants } from "@/lib/animations";
import { format } from "date-fns";

export function OperatorDashboard() {
  const { user } = useAuth();
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const { data, isLoading } = useQuery({
    queryKey: ["operator-dashboard-stats", todayStr],
    queryFn: async () => {
      try {
        const res = await dashboardApi.getStats({ date: todayStr });
        const backendData = res?.data || {};
        const attendance = backendData.attendance || [];
        const counts = backendData.counts || {};

        const presentCount = counts.presentToday || 0;
        const absentCount = counts.absentToday || 0;
        const leaveCount = counts.leaveToday || 0;
        const totalMarked = attendance.length;

        return {
          totalEmployees: counts.totalEmployees || 0,
          totalVendors: counts.totalVendors || 0,
          todayAttendance: {
            totalMarked,
            presentCount,
            absentCount,
            leaveCount,
            halfDayCount: 0,
          },
          pendingLeaves: counts.pendingLeavesCount || 0,
          pendingCorrections: 0,
          recentAttendance: attendance.slice(0, 6),
        };
      } catch (err) {
        console.warn("Failed to load operator stats", err);
        return {
          totalEmployees: 0,
          totalVendors: 0,
          todayAttendance: {
            totalMarked: 0,
            presentCount: 0,
            absentCount: 0,
            leaveCount: 0,
            halfDayCount: 0,
          },
          pendingLeaves: 0,
          pendingCorrections: 0,
          recentAttendance: [],
        };
      }
    },
  });

  if (isLoading || !data) {
    return <LoadingState message="Loading Operator Operational Console..." />;
  }

  const attendanceRate =
    data.totalEmployees > 0
      ? Math.round((data.todayAttendance.presentCount / data.totalEmployees) * 100)
      : 0;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Banner */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 p-6 text-white shadow-lg"
      >
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-xs font-semibold text-cyan-300 border border-cyan-500/30">
                <Sparkles className="h-3 w-3 text-cyan-400" />
                Operator Operations Hub
              </span>
              <span className="text-xs text-slate-400">
                {format(new Date(), "EEEE, MMMM dd, yyyy")}
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Welcome back, {user?.fullName || "Operator"}
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm text-slate-300">
              Operational console for daily workforce attendance marking, vendor data entry, employee roster updates, and bulk imports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              asChild
              className="bg-cyan-500 text-slate-950 hover:bg-cyan-400 font-semibold shadow-md cursor-pointer"
            >
              <Link to="/attendance">
                <CalendarCheck className="mr-1.5 h-4 w-4" />
                Mark Attendance
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <Link to="/employees">
                <Users className="mr-1.5 h-4 w-4" />
                Manage Employees
              </Link>
            </Button>
          </div>
        </div>
      </motion.div>

      {/* KPI Stats Grid */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          title="Active Workforce"
          value={data.totalEmployees.toLocaleString()}
          description="Registered staff across all vendors"
          icon={Users}
          variant="violet"
        />

        <StatCard
          title="Today's Marked Attendance"
          value={`${data.todayAttendance.totalMarked} / ${data.totalEmployees}`}
          description={`${data.todayAttendance.presentCount} Present (${attendanceRate}%)`}
          icon={CalendarCheck}
          variant="emerald"
        />

        <StatCard
          title="Absent / On Leave Today"
          value={`${data.todayAttendance.absentCount + data.todayAttendance.leaveCount}`}
          description={`${data.todayAttendance.absentCount} Absent, ${data.todayAttendance.leaveCount} On Leave`}
          icon={CalendarOff}
          variant="rose"
        />

        <StatCard
          title="Pending Leave / Corrections"
          value={`${data.pendingLeaves + data.pendingCorrections}`}
          description={`${data.pendingLeaves} leaves, ${data.pendingCorrections} corrections`}
          icon={Clock}
          variant="amber"
        />
      </motion.div>

      {/* Operational Quick Action Modules */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Quick Attendance Entry */}
        <Card className="border-slate-200/80 hover:shadow-md transition-shadow">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CalendarCheck className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Attendance Roster</CardTitle>
                <CardDescription className="text-xs">Fast daily entry for 1000+ staff</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-0 text-xs">
            <p className="text-slate-600">
              One-click mark everyone Present with quick absent / on-leave exception toggles and batch auto-save.
            </p>
            <Button asChild size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
              <Link to="/attendance">
                Launch Attendance Roster <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        {/* Employee Management & Bulk Import */}
        <Card className="border-slate-200/80 hover:shadow-md transition-shadow">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Employee Onboarding</CardTitle>
                <CardDescription className="text-xs">Single record or CSV bulk import</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-0 text-xs">
            <p className="text-slate-600">
              Register new hires, map employees to vendors, upload statutory documents, and perform bulk roster uploads.
            </p>
            <Button asChild size="sm" variant="outline" className="w-full">
              <Link to="/employees">
                Open Employee Management <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        {/* Vendor Roster Directory */}
        <Card className="border-slate-200/80 hover:shadow-md transition-shadow">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-sm font-semibold">Vendor Agencies</CardTitle>
                <CardDescription className="text-xs">Contractor & vendor directory</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-0 text-xs">
            <p className="text-slate-600">
              View vendor contracts, add agencies, update billing banking details, and bulk import vendor records.
            </p>
            <Button asChild size="sm" variant="outline" className="w-full">
              <Link to="/vendors">
                Open Vendor Directory <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* Today's Live Attendance Feed */}
      <motion.div variants={itemVariants}>
        <Card className="border-slate-200/80 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                Today's Roster Activity ({todayStr})
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time snapshot of employee punch-ins and marked records
              </CardDescription>
            </div>
            <Button asChild size="sm" variant="ghost" className="text-xs text-blue-600">
              <Link to="/attendance">
                View All Records <ArrowRight className="ml-1 h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentAttendance.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                No attendance punches logged yet for today. Use the button above to mark daily roster.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentAttendance.map((rec: any) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between px-6 py-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                        {rec.employees?.full_name?.charAt(0) || "E"}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          {rec.employees?.full_name || "Employee"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {rec.employees?.employee_code} • {rec.employees?.department || "General"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {rec.check_in && (
                        <span className="text-[11px] text-slate-500 font-mono">
                          In: {rec.check_in}
                        </span>
                      )}
                      <StatusBadge status={rec.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
