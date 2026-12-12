import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Users,
  FileCheck,
  CalendarCheck,
  CalendarOff,
  Briefcase,
  Plus,
  ArrowRight,
  Sparkles,
  ClipboardCheck,
} from "lucide-react";
import { motion } from "framer-motion";
import { dashboardApi } from "@/lib/api-client";
import { getProjects } from "@/lib/client-project-pnl-store";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatCard } from "@/components/shared/StatCard";
import { LoadingState } from "@/components/shared/LoadingState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { containerVariants, itemVariants } from "@/lib/animations";
import { format } from "date-fns";

export function HRDashboard() {
  const todayStr = format(new Date(), "yyyy-MM-dd");

  const { data, isLoading } = useQuery({
    queryKey: ["hr-dashboard-stats", todayStr],
    queryFn: async () => {
      try {
        const res = await dashboardApi.getStats({ date: todayStr });
        const backendData = res?.data || {};
        const employees = backendData.employees || [];
        const counts = backendData.counts || {};
        const pendingLeaves = backendData.pendingLeaves || [];

        const allProjects = backendData.projects || getProjects();
        const totalProjects = counts.totalProjects || allProjects.length;
        const activeProjects = counts.activeProjects || allProjects.filter((p: any) => p.status === "active").length;

        return {
          totalEmployees: counts.totalEmployees || employees.length,
          totalProjects,
          activeProjects,
          presentToday: counts.presentToday || 0,
          absentToday: counts.absentToday || 0,
          pendingDocsCount: 0,
          pendingDocsList: [],
          pendingLeavesCount: counts.pendingLeavesCount || pendingLeaves.length,
          pendingLeavesList: pendingLeaves,
          pendingCorrectionsCount: 0,
          pendingCorrectionsList: [],
          openingsCount: counts.openPositions || 0,
          issuedInventoryCount: 0,
          recentEmployees: employees.slice(0, 5),
        };
      } catch (err) {
        console.warn("Failed to load HR dashboard stats", err);
        const allProjects = getProjects();
        return {
          totalEmployees: 0,
          totalProjects: allProjects.length,
          activeProjects: allProjects.filter((p) => p.status === "active").length,
          presentToday: 0,
          absentToday: 0,
          pendingDocsCount: 0,
          pendingDocsList: [],
          pendingLeavesCount: 0,
          pendingLeavesList: [],
          pendingCorrectionsCount: 0,
          pendingCorrectionsList: [],
          openingsCount: 0,
          issuedInventoryCount: 0,
          recentEmployees: [],
        };
      }
    },
  });

  if (isLoading) {
    return <LoadingState message="Loading HR operations overview..." />;
  }

  const stats = data || {
    totalEmployees: 0,
    totalProjects: 0,
    activeProjects: 0,
    presentToday: 0,
    absentToday: 0,
    pendingDocsCount: 0,
    pendingDocsList: [],
    pendingLeavesCount: 0,
    pendingLeavesList: [],
    pendingCorrectionsCount: 0,
    pendingCorrectionsList: [],
    openingsCount: 0,
    issuedInventoryCount: 0,
    recentEmployees: [],
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <PageHeader
        title="Human Resources Dashboard"
        description="Workforce operations, document verification queues, leave approvals, and talent acquisition."
        badge="HR Management"
      />

      {/* KPI Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Workforce"
          value={stats.totalEmployees}
          description="Across partner vendors"
          icon={Users}
          variant="blue"
        />
        <StatCard
          title="Pending Documents"
          value={stats.pendingDocsCount}
          description="Verification required"
          icon={FileCheck}
          badge={stats.pendingDocsCount > 0 ? "Action Needed" : undefined}
          variant="amber"
        />
        <StatCard
          title="Total Projects"
          value={stats.totalProjects}
          description={`${stats.activeProjects} operational deployment sites`}
          icon={Briefcase}
          badge="Operations"
          variant="emerald"
        />
        <StatCard
          title="Leave Requests"
          value={stats.pendingLeavesCount}
          description="Awaiting HR sign-off"
          icon={CalendarOff}
          variant="violet"
        />
      </motion.div>

      {/* Quick Actions Panel */}
      <motion.div variants={itemVariants}>
        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/70 via-indigo-50/50 to-slate-50/80 p-5 shadow-xs backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                HR Operational Quick Actions
              </h3>
              <p className="text-xs text-slate-500">Jump directly to common workforce lifecycle workflows</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-xs shadow-md shadow-blue-500/20 hover:from-blue-700 hover:to-indigo-700 cursor-pointer">
                <Link to="/employees">
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add Employee
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/attendance">
                  <CalendarCheck className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Mark Attendance
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/documents">
                  <FileCheck className="mr-1.5 h-3.5 w-3.5 text-amber-600" /> Review Documents
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/leave">
                  <CalendarOff className="mr-1.5 h-3.5 w-3.5 text-rose-600" /> Review Leaves
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-xl border-slate-200/80 bg-white font-medium text-xs shadow-2xs hover:bg-slate-50">
                <Link to="/recruitment">
                  <Briefcase className="mr-1.5 h-3.5 w-3.5 text-indigo-600" /> Job Openings
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Action Queues */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Document Verifications */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileCheck className="h-4 w-4 text-amber-600" />
                Document Verification Queue
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Uploaded identification proofs requiring verification for activation
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Link to="/documents">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {stats.pendingDocsList.length > 0 ? (
              stats.pendingDocsList.slice(0, 5).map((doc: any) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/30 p-3.5 text-sm transition-all hover:bg-amber-50/60"
                >
                  <div>
                    <p className="font-bold text-slate-900">{doc.employees?.full_name}</p>
                    <p className="text-xs text-slate-500 uppercase tracking-wide font-semibold mt-0.5">
                      {doc.document_type.replace(/_/g, " ")}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="outline" className="rounded-lg bg-white border-amber-200 text-amber-700 hover:bg-amber-100 font-semibold text-xs shadow-2xs">
                    <Link to="/documents">Verify</Link>
                  </Button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                All employee documents are up to date!
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Leave Requests */}
        <Card className="rounded-2xl border border-slate-200/80 bg-white/90 shadow-xs backdrop-blur-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-indigo-600" />
                Pending Leave Requests
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Submitted applications awaiting HR operational sign-off
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Link to="/leave">
                View All <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {stats.pendingLeavesList.length > 0 ? (
              stats.pendingLeavesList.slice(0, 5).map((leave: any) => (
                <div
                  key={leave.id}
                  className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/30 p-3.5 text-sm transition-all hover:bg-indigo-50/60"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-900">{leave.employees?.full_name}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-indigo-700 uppercase">{leave.leave_type}</span> • {leave.days} Day(s) ({leave.start_date} to {leave.end_date})
                    </p>
                    <p className="text-xs text-slate-600 italic">"{leave.reason}"</p>
                  </div>
                  <Button asChild size="sm" className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs shadow-2xs">
                    <Link to="/leave">Review</Link>
                  </Button>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-sm text-slate-400">
                No leave requests currently pending.
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
