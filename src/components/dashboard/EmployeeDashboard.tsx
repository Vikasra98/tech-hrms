import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  CalendarOff,
  Receipt,
  Package,
  Building2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { motion } from "framer-motion";
import { employeesApi, attendanceApi, leavesApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { StatCard } from "@/components/shared/StatCard";
import { LoadingState } from "@/components/shared/LoadingState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { INR } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { containerVariants, itemVariants } from "@/lib/animations";
import { format } from "date-fns";

export function EmployeeDashboard() {
  const { user } = useAuth();
  const currentMonthStart = format(new Date(), "yyyy-MM-01");

  const { data, isLoading } = useQuery({
    queryKey: ["employee-personal-dashboard", user?.id],
    queryFn: async () => {
      if (!user) return null;

      try {
        // 1. Employee Profile
        const empsRes = await employeesApi.getAll();
        const emps = empsRes?.data || [];
        const employee = emps.find((e: any) => e.user_id === user.id || e.email === user.email) || emps[0] || null;

        if (!employee) return null;

        // 2. Attendance this month
        let attendance: any[] = [];
        try {
          const attRes = await attendanceApi.getAll({ employee_id: employee.id });
          attendance = attRes?.data || [];
        } catch (e) {
          attendance = [];
        }

        // 3. Pending leave requests
        let leaveRequests: any[] = [];
        try {
          const lRes = await leavesApi.getAll({ employee_id: employee.id });
          leaveRequests = lRes?.data || [];
        } catch (e) {
          leaveRequests = [];
        }

        const presentCount = attendance.filter((a) => a.status === "present").length;
        const absentCount = attendance.filter((a) => a.status === "absent").length;
        const leaveCount = attendance.filter((a) => a.status === "leave" || a.status === "half_day").length;

        return {
          employee: {
            ...employee,
            full_name: employee.full_name || `${employee.first_name || ""} ${employee.last_name || ""}`.trim(),
            employee_code: employee.employee_code || (employee.id ? `EMP-${employee.id.substring(0, 5).toUpperCase()}` : "EMP"),
            vendors: employee.client ? { name: employee.client.name, code: employee.client.code } : null,
          },
          presentCount,
          absentCount,
          leaveCount,
          leaveRequests,
          latestPayslip: null,
          inventory: [],
          documents: [],
        };
      } catch (err) {
        console.warn("Failed to load employee dashboard data", err);
        return null;
      }
    },
    enabled: !!user,
  });

  if (isLoading) {
    return <LoadingState message="Loading your employee portal..." />;
  }

  const emp = data?.employee;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Welcome Banner */}
      <motion.div
        variants={itemVariants}
        className="relative overflow-hidden rounded-2xl login-mesh-bg p-6 text-white shadow-lg sm:p-8 border border-white/10"
      >
        <div className="absolute -top-12 -right-12 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-semibold text-blue-200 backdrop-blur-md">
              <Building2 className="h-3.5 w-3.5 text-blue-300" />
              <span>Assigned Vendor: {emp?.vendors?.name || "Direct Assignment"}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl text-white">
              Welcome back, {emp?.full_name || user?.fullName}
            </h1>
            <p className="text-xs text-slate-300">
              Employee ID: <span className="font-bold text-white">{emp?.employee_code || "N/A"}</span> •{" "}
              <span className="text-blue-200">{emp?.designation || "Staff"}</span> • {emp?.department || "Operations"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild size="sm" className="rounded-xl bg-white text-slate-900 font-semibold text-xs hover:bg-slate-100 shadow-md cursor-pointer">
              <Link to="/my-leave">
                <CalendarOff className="mr-1.5 h-3.5 w-3.5 text-blue-600" /> Apply for Leave
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="rounded-xl bg-white/10 hover:bg-white/20 text-white border-white/20 font-semibold text-xs backdrop-blur-sm cursor-pointer">
              <Link to="/my-payslips">
                <Receipt className="mr-1.5 h-3.5 w-3.5 text-emerald-400" /> View Payslips
              </Link>
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Quick KPI Overview */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Days Present (Month)"
          value={data?.presentCount || 0}
          description="Verified attendance records"
          icon={CalendarCheck}
          variant="emerald"
        />
        <StatCard
          title="Days Absent"
          value={data?.absentCount || 0}
          description="Days recorded absent"
          icon={CalendarOff}
          variant="rose"
        />
        <StatCard
          title="Assigned Equipment"
          value={data?.inventory?.length || 0}
          description="Assets in active custody"
          icon={Package}
          variant="teal"
        />
        <StatCard
          title="Latest Net Salary"
          value={data?.latestPayslip ? INR.format(Number(data.latestPayslip.net_salary)) : "—"}
          description={
            data?.latestPayslip?.payment_status === "paid" ? "Disbursed to Bank" : "Pending or processing"
          }
          icon={Receipt}
          variant="blue"
        />
      </motion.div>

      {/* Quick Links & Information Grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Assigned Inventory Card */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Package className="h-4 w-4 text-blue-600" />
                My Equipment
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">Hardware assets currently assigned to you</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Link to="/my-inventory">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {data?.inventory && data.inventory.length > 0 ? (
              data.inventory.map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs transition-all hover:bg-slate-100/60"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Package className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">
                        {item.inventory_items?.item_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.inventory_items?.category} • S/N: <span className="font-mono">{item.inventory_items?.serial_number || "N/A"}</span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge status="issued" className="text-[10px] py-0" />
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-slate-400">
                No company equipment currently assigned.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Recent Leave Requests */}
        <Card className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CalendarOff className="h-4 w-4 text-indigo-600" />
                My Leave Applications
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">Recent time-off requests and approval status</CardDescription>
            </div>
            <Button asChild size="sm" className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-xs shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer">
              <Link to="/my-leave">Apply New</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {data?.leaveRequests && data.leaveRequests.length > 0 ? (
              data.leaveRequests.map((req: any) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs transition-all hover:bg-slate-100/60"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 uppercase tracking-wide">{req.leave_type}</span>
                      <span className="text-slate-500 font-medium">({req.days} days)</span>
                    </div>
                    <p className="text-slate-500">
                      {req.start_date} to {req.end_date} • Reason: "{req.reason}"
                    </p>
                  </div>
                  <StatusBadge status={req.status} className="text-[10px]" />
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-slate-400">
                No leave requests submitted yet.
              </p>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
