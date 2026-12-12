import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck,
  Calendar,
  Clock,
  ArrowRight,
  CalendarDays,
  Table2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { EmployeeAttendanceCalendarView } from "@/components/attendance/EmployeeAttendanceCalendarView";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { attendanceApi } from "@/lib/api-client";

export const Route = createFileRoute("/_app/my-attendance")({
  component: MyAttendancePage,
});

function MyAttendancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<"table" | "calendar">("calendar");

  // Query own employee
  const { data: employee } = useQuery({
    queryKey: ["my-employee-profile-att", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("employees")
        .select("id, full_name, employee_code, vendor_id, designation, department, mobile, father_spouse_name")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // Query own attendance (Axios attendanceApi with Supabase fallback)
  const { data: attendance = [], isLoading } = useQuery({
    queryKey: ["my-attendance-records", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];
      try {
        const res = await attendanceApi.getAll({ employee_id: employee.id });
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data.map((r: any) => ({
            id: r.id,
            work_date: r.work_date || r.date,
            status: r.status,
            check_in: r.check_in || r.check_in_time,
            check_out: r.check_out || r.check_out_time,
            working_hours: r.working_hours,
          }));
        }
      } catch {
        // Backend offline
      }

      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("employee_id", employee.id)
        .order("work_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!employee?.id,
  });

  // Create a single-element employees array for CalendarView
  const employeesList = useMemo(() => {
    return employee ? [employee] : [];
  }, [employee]);

  const handleExportMyAttendanceExcel = () => {
    exportToExcel(
      "My_Attendance",
      attendance.map((att: any, idx: number) => ({
        "S No.": idx + 1,
        "Work Date": att.work_date || "",
        "Check In": att.check_in ? att.check_in.slice(0, 5) : "—",
        "Check Out": att.check_out ? att.check_out.slice(0, 5) : "—",
        "Working Hours": att.working_hours || "—",
        Status: att.status || "",
        Remarks: att.remarks || "",
      })),
      "My Attendance"
    );
  };

  const now = new Date();

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance Record"
        description="View your daily attendance history and monthly calendar overview."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportMyAttendanceExcel} />
            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200">
              <Button
                type="button"
                size="sm"
                variant={viewMode === "calendar" ? "default" : "ghost"}
                onClick={() => setViewMode("calendar")}
                className={`h-8 px-3 text-xs font-bold gap-1.5 ${
                  viewMode === "calendar"
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" /> Calendar
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "table" ? "default" : "ghost"}
                onClick={() => setViewMode("table")}
                className={`h-8 px-3 text-xs font-bold gap-1.5 ${
                  viewMode === "table"
                    ? "bg-slate-800 hover:bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Log Table
              </Button>
            </div>

            <Button size="sm" asChild variant="outline">
              <Link to="/my-corrections">
                <Clock className="mr-1.5 h-3.5 w-3.5" /> Request Correction
              </Link>
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading your attendance history..." />
      ) : viewMode === "calendar" ? (
        /* ===== Calendar View (matching the uploaded image) ===== */
        <EmployeeAttendanceCalendarView
          employees={employeesList}
          defaultEmployeeId={employee?.id}
          initialYear={now.getFullYear()}
          initialMonthIndex={now.getMonth()}
          vendorId={employee?.vendor_id || ""}
          isLocked={false}
          canEdit={false}
          showCancelButton={false}
        />
      ) : attendance.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="No attendance entries recorded"
          description="Your attendance will be logged here as HR marks daily shifts."
        />
      ) : (
        /* ===== Table View (existing log table) ===== */
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Work Date</TableHead>
                <TableHead className="font-semibold">Check-In</TableHead>
                <TableHead className="font-semibold">Check-Out</TableHead>
                <TableHead className="font-semibold">Working Hours</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="text-right font-semibold">Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {attendance.map((att: any) => (
                <TableRow key={att.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {att.work_date}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-slate-600">
                      {att.check_in ? att.check_in.slice(0, 5) : "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-slate-600">
                      {att.check_out ? att.check_out.slice(0, 5) : "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-medium text-slate-700">
                      {att.working_hours ? `${att.working_hours} hrs` : "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={att.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="text-xs text-slate-500">{att.remarks || "—"}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
