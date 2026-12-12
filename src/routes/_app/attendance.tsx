import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Calendar as CalendarIcon,
  Lock,
  Unlock,
  Search,
  Building2,
  Upload,
  Download,
  UserX,
  UserCheck,
  Printer,
  ChevronRight,
  Home,
  Users,
  CalendarCheck,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Clock,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { exportToExcel } from "@/lib/excel-export";
import { BulkImportDialog, type ImportColumn } from "@/components/shared/BulkImportDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { clientsApi, employeesApi, attendanceApi, attendanceLocksApi } from "@/lib/api-client";
import { getClients } from "@/lib/client-project-pnl-store";

export const Route = createFileRoute("/_app/attendance")({
  component: AttendancePage,
});

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function AttendancePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperadmin = user?.role === "superadmin";
  const isHR = user?.role === "hr";
  const isOperator = user?.role === "operator";
  const canEdit = isSuperadmin || isHR || isOperator;

  const [selectedVendor, setSelectedVendor] = useState<string>("");

  // Month & Year state
  const currentDate = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(currentDate.getFullYear());
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(currentDate.getMonth());

  // Search & pagination
  const [searchTerm, setSearchTerm] = useState("");
  const [showCount, setShowCount] = useState<number>(20);

  // Dialogs state
  const [printSlipEmp, setPrintSlipEmp] = useState<any | null>(null);
  const [unlockDialogOpen, setUnlockDialogOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState("");
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);

  // Month date representation (first of month: YYYY-MM-01)
  const monthDate = `${selectedYear}-${String(selectedMonthIndex + 1).padStart(2, "0")}-01`;

  // 1. Query vendors / clients
  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-attendance-list"],
    queryFn: async () => {
      try {
        const res = await clientsApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          if (!selectedVendor) setSelectedVendor(res.data[0].id);
          return res.data;
        }
      } catch {
        // ignore
      }
      return getClients();
    },
  });

  // 2. Query lock status for this vendor & month
  const { data: lockRecord } = useQuery({
    queryKey: ["attendance-lock-status", selectedVendor, monthDate],
    queryFn: async () => {
      if (!selectedVendor) return null;
      try {
        const res = await attendanceLocksApi.getStatus({ vendor_id: selectedVendor, month: monthDate });
        const list = res?.data || [];
        return list.find((l: any) => l.vendor_id === selectedVendor || l.client_id === selectedVendor) || null;
      } catch (err) {
        console.warn("Failed to fetch attendance lock status:", err);
        return null;
      }
    },
    enabled: !!selectedVendor,
    retry: 1,
  });

  const isLocked = lockRecord?.is_locked ?? false;
  const isPayoutApproved = lockRecord?.is_payout_approved ?? false;

  // 3. Query employees for selected vendor
  const { data: employees = [], isLoading: employeesLoading } = useQuery({
    queryKey: ["attendance-employees", selectedVendor],
    queryFn: async () => {
      if (!selectedVendor) return [];
      try {
        const res = await employeesApi.getAll({ client_id: selectedVendor });
        if (res?.success && Array.isArray(res.data)) {
          return res.data.map((e: any) => ({
            id: e.id,
            full_name: e.full_name || `${e.first_name || ""} ${e.last_name || ""}`.trim(),
            employee_code: e.employee_code,
            designation: e.designation,
            department: e.department,
            mobile: e.mobile || e.mobile_number,
            father_spouse_name: e.father_spouse_name || e.father_name,
            status: e.status || "active",
          }));
        }
      } catch (err) {
        console.warn("Employees fetch failed:", err);
      }
      return [];
    },
    enabled: !!selectedVendor,
  });

  // Total calendar days in selected month
  const daysInSelectedMonth = useMemo(() => {
    return new Date(selectedYear, selectedMonthIndex + 1, 0).getDate();
  }, [selectedYear, selectedMonthIndex]);

  // 4. Query Monthly Attendance Records from Backend API
  const { data: monthlyRecords = [], isLoading: monthlyLoading } = useQuery({
    queryKey: ["attendance-records-monthly", selectedVendor, selectedYear, selectedMonthIndex],
    queryFn: async () => {
      if (!selectedVendor) return [];
      const mStr = String(selectedMonthIndex + 1).padStart(2, "0");
      const startDate = `${selectedYear}-${mStr}-01`;
      const endDate = `${selectedYear}-${mStr}-${String(daysInSelectedMonth).padStart(2, "0")}`;

      try {
        const res = await attendanceApi.getAll({
          client_id: selectedVendor,
          start_date: startDate,
          end_date: endDate,
        });
        if (res?.success && Array.isArray(res.data)) {
          return res.data.map((r: any) => ({
            id: r.id,
            employee_id: r.employee_id,
            work_date: r.work_date || r.date,
            status: r.status,
            working_hours: r.working_hours,
            updated_at: r.updated_at || r.updatedAt,
          }));
        }
      } catch (err) {
        console.warn("Backend monthly attendance query error:", err);
      }
      return [];
    },
    enabled: !!selectedVendor,
  });

  // Aggregate monthly attendance by employee: calculates Total Present and Total Absent days
  const employeeAttendanceSummary = useMemo(() => {
    const summaryMap = new Map<
      string,
      {
        present: number;
        absent: number;
        halfDay: number;
        leave: number;
        totalRecords: number;
        lastUpdated?: string;
      }
    >();

    monthlyRecords.forEach((rec: any) => {
      if (!rec.employee_id) return;
      const current = summaryMap.get(rec.employee_id) || {
        present: 0,
        absent: 0,
        halfDay: 0,
        leave: 0,
        totalRecords: 0,
      };

      current.totalRecords += 1;
      const st = (rec.status || "").toLowerCase();

      if (st === "present") {
        current.present += 1;
      } else if (st === "half_day") {
        current.present += 0.5;
        current.absent += 0.5;
        current.halfDay += 1;
      } else if (st === "leave") {
        current.leave += 1;
        current.absent += 1;
      } else if (st === "weekly_off" || st === "holiday") {
        // Off days
      } else {
        current.absent += 1;
      }

      if (rec.updated_at) {
        current.lastUpdated = rec.updated_at;
      }

      summaryMap.set(rec.employee_id, current);
    });

    return summaryMap;
  }, [monthlyRecords]);

  // Lock Month Mutation
  const lockMutation = useMutation({
    mutationFn: async () => {
      await attendanceLocksApi.lock({
        vendor_id: selectedVendor,
        month_date: monthDate,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-lock-status"] });
      toast.success("Attendance month locked successfully. Uploading attendance is now frozen.");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to lock attendance");
    },
  });

  // Unlock Month Mutation
  const unlockMutation = useMutation({
    mutationFn: async () => {
      if (isPayoutApproved) {
        throw new Error("Attendance cannot be unlocked because payout for this month has already been approved and finalized.");
      }
      if (!isSuperadmin) throw new Error("Only Superadmin can unlock attendance months.");
      await attendanceLocksApi.unlock({
        vendor_id: selectedVendor,
        month_date: monthDate,
        unlock_reason: unlockReason,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-lock-status"] });
      setUnlockDialogOpen(false);
      setUnlockReason("");
      toast.success("Attendance month unlocked by Superadmin");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to unlock attendance");
    },
  });

  // Bulk import columns configuration (Focus on Present & Absent days)
  const attendanceColumns: ImportColumn[] = [
    { key: "employee_code", label: "Employee Code *", required: true, defaultValue: "45698" },
    { key: "present_days", label: "Present Days *", required: true, defaultValue: "26" },
    { key: "absent_days", label: "Absent Days (optional)", required: false, defaultValue: "4" },
    { key: "remarks", label: "Remarks (optional)", required: false, defaultValue: "Monthly upload" },
  ];

  // Bulk import processor: Supports Present/Absent days, Daily logs, or Matrix columns
  const handleBulkImportAttendance = async (validRows: Record<string, any>[]) => {
    if (isPayoutApproved) {
      toast.error(
        `Attendance for ${MONTH_NAMES[selectedMonthIndex]} ${selectedYear} cannot be modified because payout has already been approved and finalized.`
      );
      throw new Error(`Payout for this month has already been approved.`);
    }

    if (isLocked && !isSuperadmin) {
      toast.error(
        `Attendance for ${MONTH_NAMES[selectedMonthIndex]} ${selectedYear} is locked. You cannot upload attendance for a locked month.`
      );
      throw new Error(`Attendance for this month is locked.`);
    }

    const empCodeMap = new Map<string, any>();
    employees.forEach((e: any) => {
      if (e.employee_code) empCodeMap.set(String(e.employee_code).trim().toLowerCase(), e);
      if (e.id) empCodeMap.set(String(e.id).trim().toLowerCase(), e);
      if (e.full_name) empCodeMap.set(String(e.full_name).trim().toLowerCase(), e);
    });

    const mStr = String(selectedMonthIndex + 1).padStart(2, "0");
    const recordsToSave: any[] = [];

    validRows.forEach((r) => {
      const rawCode = (
        r.employee_code ||
        r.code ||
        r.emp_code ||
        r.employee_id ||
        r.employee ||
        ""
      )
        .toString()
        .trim()
        .toLowerCase();
      const rawName = (r.employee_name || r.name || r.full_name || "")
        .toString()
        .trim()
        .toLowerCase();

      let emp = empCodeMap.get(rawCode);
      if (!emp && rawName) {
        emp = empCodeMap.get(rawName);
      }
      if (!emp && rawCode) {
        const numOnly = rawCode.replace(/[^0-9]/g, "");
        if (numOnly) {
          emp = employees.find((e: any) => {
            const eCode = String(e.employee_code || "").replace(/[^0-9]/g, "");
            return eCode === numOnly;
          });
        }
      }
      if (!emp) return;

      const empId = emp.id;
      const clientId = emp.client_id || emp.vendor_id || selectedVendor;

      // Helper to clean numeric values from string (e.g. "'15", " 15 ", "15.0")
      const cleanNum = (val: any): number | null => {
        if (val === undefined || val === null) return null;
        const str = String(val).replace(/['"`\s]/g, "").trim();
        if (!str) return null;
        const n = parseFloat(str);
        return isNaN(n) ? null : n;
      };

      const rawP = cleanNum(
        r.present_days ??
        r.present ??
        r.no_of_present_days ??
        r.total_present ??
        r["present_days"] ??
        r["present days"] ??
        r.p_days
      );
      const rawA = cleanNum(
        r.absent_days ??
        r.absent ??
        r.no_of_absent_days ??
        r.total_absent ??
        r["absent_days"] ??
        r["absent days"] ??
        r.a_days
      );

      // Check if format is Day Matrix: has day_1, day_2 ... or 1, 2, 3 ...
      const dayKeys = Object.keys(r).filter((k) => /^(day_)?([1-9]|[12][0-9]|3[01])$/i.test(k));

      if (rawP !== null || rawA !== null) {
        // Primary format: Summary present and absent days
        let totalSundays = 0;
        for (let d = 1; d <= daysInSelectedMonth; d++) {
          const dateObj = new Date(selectedYear, selectedMonthIndex, d);
          if (dateObj.getDay() === 0) totalSundays++;
        }
        const totalWorkingDays = daysInSelectedMonth - totalSundays;

        let pDays = 0;
        if (rawP !== null) {
          pDays = Math.min(daysInSelectedMonth, Math.max(0, rawP));
        } else if (rawA !== null) {
          pDays = Math.max(0, totalWorkingDays - rawA);
        }

        let remainingPresent = pDays;
        const sundayPresentCount = Math.max(0, pDays - totalWorkingDays);
        let remainingSundayPresent = sundayPresentCount;

        for (let d = 1; d <= daysInSelectedMonth; d++) {
          const dateObj = new Date(selectedYear, selectedMonthIndex, d);
          const isSunday = dateObj.getDay() === 0;
          let st = "absent";

          if (isSunday) {
            if (remainingSundayPresent > 0) {
              st = "present";
              remainingSundayPresent -= 1;
              remainingPresent -= 1;
            } else {
              st = "weekly_off";
            }
          } else if (remainingPresent > 0) {
            if (remainingPresent >= 1) {
              st = "present";
              remainingPresent -= 1;
            } else {
              st = "half_day";
              remainingPresent = 0;
            }
          } else {
            st = "absent";
          }

          const dayStr = String(d).padStart(2, "0");
          recordsToSave.push({
            employee_id: empId,
            client_id: clientId,
            work_date: `${selectedYear}-${mStr}-${dayStr}`,
            status: st,
            working_hours: st === "present" ? 8 : st === "half_day" ? 4 : 0,
            remarks: r.remarks || `Bulk import: ${pDays} present days`,
          });
        }
      } else if (dayKeys.length > 0) {
        // Matrix format
        dayKeys.forEach((key) => {
          const match = key.match(/\d+/);
          if (!match) return;
          const dayNum = parseInt(match[0], 10);
          if (dayNum < 1 || dayNum > daysInSelectedMonth) return;

          const val = (r[key] || "").toString().trim().toLowerCase();
          let st = "absent";
          if (val === "p" || val === "present" || val === "1") st = "present";
          else if (val === "hd" || val === "half" || val === "half_day" || val === "0.5") st = "half_day";
          else if (val === "l" || val === "leave") st = "leave";
          else if (val === "wo" || val === "off" || val === "weekly_off") st = "weekly_off";
          else if (val === "h" || val === "holiday") st = "holiday";

          const dayStr = String(dayNum).padStart(2, "0");
          recordsToSave.push({
            employee_id: empId,
            client_id: clientId,
            work_date: `${selectedYear}-${mStr}-${dayStr}`,
            status: st,
            working_hours: st === "present" ? 8 : st === "half_day" ? 4 : 0,
            remarks: `Bulk import ${MONTH_NAMES[selectedMonthIndex]} ${selectedYear}`,
          });
        });
      } else {
        // Daily row log format: employee_code, work_date, status
        const rawDate = r.work_date || r.date || `${selectedYear}-${mStr}-01`;
        let st = (r.status || "present").toString().trim().toLowerCase();
        if (st === "p") st = "present";
        if (st === "a") st = "absent";
        if (st === "hd" || st === "half") st = "half_day";
        if (st === "l") st = "leave";

        recordsToSave.push({
          employee_id: empId,
          client_id: clientId,
          work_date: rawDate,
          status: st,
          check_in: r.check_in ? `${r.check_in}:00` : st === "present" ? "09:00:00" : null,
          check_out: r.check_out ? `${r.check_out}:00` : st === "present" ? "18:00:00" : null,
          working_hours: parseFloat(r.working_hours) || (st === "present" ? 8 : st === "half_day" ? 4 : 0),
          remarks: r.remarks || `Bulk import`,
        });
      }
    });

    if (recordsToSave.length === 0) {
      throw new Error(
        "No matching employees found in uploaded file. Please make sure the 'employee_code' column matches your registered staff."
      );
    }

    // Save to MySQL backend (which automatically upserts/updates existing records & recalculates payroll)
    await attendanceApi.bulkMark(recordsToSave);

    await queryClient.invalidateQueries({
      queryKey: ["attendance-records-monthly", selectedVendor, selectedYear, selectedMonthIndex],
    });
    queryClient.invalidateQueries({ queryKey: ["all-payslips-directory"] });
    queryClient.invalidateQueries({ queryKey: ["payroll-batches"] });
    queryClient.invalidateQueries({ queryKey: ["payroll-items"] });

    toast.success(
      `Successfully calculated & updated attendance for ${validRows.length} employee(s)!`
    );
    return { count: recordsToSave.length };
  };

  // Sample CSV template generator
  const handleDownloadTemplate = () => {
    const mStr = String(selectedMonthIndex + 1).padStart(2, "0");
    const headers = ["employee_code", "employee_name", "month", "present_days", "absent_days", "remarks"];
    const rows = (employees.length > 0 ? employees : [
      { employee_code: "45698", full_name: "Aakash Kumar" },
      { employee_code: "45699", full_name: "Pooja Sharma" },
      { employee_code: "45700", full_name: "Rahul Verma" },
    ]).slice(0, 15).map((emp: any) => [
      emp.employee_code || "EMP-001",
      `"${emp.full_name || "Employee"}"`,
      `"${selectedYear}-${mStr}"`,
      String(Math.max(0, daysInSelectedMonth - 4)),
      "4",
      `"Regular Roster"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `attendance_import_template_${selectedYear}_${mStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Downloaded sample attendance CSV template!");
  };

  // Export Attendance Report (Excel) for filtered employees
  const handleExportAttendanceReport = () => {
    const currentVendor = vendors.find((v: any) => v.id === selectedVendor);
    const vendorName = currentVendor?.name || "All Clients";
    const monthName = MONTH_NAMES[selectedMonthIndex];

    const statusLabel = isPayoutApproved
      ? "Locked (Payout Approved)"
      : isLocked
      ? "Locked (Payroll Processed)"
      : "Open / Unlocked";

    const rows = filteredEmployees.map((emp: any, idx: number) => {
      const summary = employeeAttendanceSummary.get(emp.id) || {
        present: 0,
        absent: daysInSelectedMonth,
        halfDay: 0,
        leave: 0,
        totalRecords: 0,
      };

      const payableDays = summary.present;

      return {
        "S.No": idx + 1,
        "Employee Code": emp.employee_code || "",
        "Employee Name": emp.full_name || "",
        "Father/Spouse Name": emp.father_spouse_name || "",
        Designation: emp.designation || "",
        "Department/Project": emp.department || "",
        "Client/Vendor": vendorName,
        Month: `${monthName} ${selectedYear}`,
        "Total Calendar Days": daysInSelectedMonth,
        "Present Days": summary.present,
        "Half Days": summary.halfDay,
        "Absent Days": summary.absent,
        "Leaves/Offs": summary.leave,
        "Payable Days": payableDays,
        "Lock Status": statusLabel,
        "Exported Date": new Date().toLocaleDateString("en-IN"),
      };
    });

    const cleanVendor = vendorName.replace(/[^a-zA-Z0-9]/g, "_");
    exportToExcel(`Attendance_Report_${cleanVendor}_${monthName}_${selectedYear}`, rows, "Attendance");
  };

  // Filter employees by search query
  const filteredEmployees = useMemo(() => {
    if (!searchTerm.trim()) return employees;
    const q = searchTerm.toLowerCase();
    return employees.filter(
      (e: any) =>
        e.full_name.toLowerCase().includes(q) ||
        (e.employee_code && e.employee_code.toLowerCase().includes(q)) ||
        (e.designation && e.designation.toLowerCase().includes(q)) ||
        (e.department && e.department.toLowerCase().includes(q)) ||
        (e.mobile && e.mobile.includes(q))
    );
  }, [employees, searchTerm]);

  // Overall statistics calculated from imported data
  const overallStats = useMemo(() => {
    let totalPresent = 0;
    let totalAbsent = 0;
    let employeesWithRecords = 0;

    employees.forEach((emp: any) => {
      const summary = employeeAttendanceSummary.get(emp.id);
      if (summary && summary.totalRecords > 0) {
        employeesWithRecords += 1;
        totalPresent += summary.present;
        totalAbsent += summary.absent;
      }
    });

    const totalPossibleDays = employees.length * daysInSelectedMonth;
    const complianceRate =
      totalPossibleDays > 0 ? ((totalPresent / totalPossibleDays) * 100).toFixed(1) : "0.0";

    const avgPresent = employeesWithRecords > 0 ? (totalPresent / employeesWithRecords).toFixed(1) : "0.0";
    const avgAbsent = employeesWithRecords > 0 ? (totalAbsent / employeesWithRecords).toFixed(1) : "0.0";

    return {
      totalEmployees: employees.length,
      employeesWithRecords,
      totalPresent,
      totalAbsent,
      avgPresent,
      avgAbsent,
      complianceRate,
    };
  }, [employees, employeeAttendanceSummary, daysInSelectedMonth]);

  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
            <span className="font-bold text-slate-800">HRMS</span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <Home className="h-3.5 w-3.5 text-slate-600" />
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <CalendarIcon className="h-3.5 w-3.5 text-slate-600" />
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-blue-700 font-bold">Monthly Attendance</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Attendance Module
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                isPayoutApproved
                  ? "bg-red-50 text-red-800 border-red-300"
                  : isLocked
                  ? "bg-amber-50 text-amber-800 border-amber-300"
                  : "bg-emerald-50 text-emerald-800 border-emerald-300"
              }`}
            >
              {isPayoutApproved ? (
                <>
                  <Lock className="h-3 w-3 text-red-700" /> Locked • Payout Approved
                </>
              ) : isLocked ? (
                <>
                  <Lock className="h-3 w-3 text-amber-700" /> Locked for Payroll
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3 text-emerald-700" /> Open for Uploads
                </>
              )}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Export Attendance Report Button (Item 6: Export option after locking attendance) */}
          <Button
            size="sm"
            onClick={handleExportAttendanceReport}
            className={`gap-1.5 text-xs h-9 font-bold shadow-xs transition-colors cursor-pointer ${
              isLocked || isPayoutApproved
                ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20"
                : "bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
            }`}
          >
            <FileSpreadsheet className={`h-3.5 w-3.5 ${isLocked || isPayoutApproved ? "text-white" : "text-emerald-600"}`} />
            Export Excel
          </Button>

          {/* Download Template */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            className="gap-1.5 text-xs h-9 bg-white border-slate-300 hover:bg-slate-50 font-semibold shadow-2xs"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" /> Download Template
          </Button>

          {/* Bulk Import Button */}
          {canEdit && (
            <Button
              size="sm"
              onClick={() => {
                if (isPayoutApproved) {
                  toast.error(
                    `Attendance for ${MONTH_NAMES[selectedMonthIndex]} ${selectedYear} cannot be modified because payout has already been approved and finalized.`
                  );
                  return;
                }
                if (isLocked && !isSuperadmin) {
                  toast.error(
                    `Attendance for ${MONTH_NAMES[selectedMonthIndex]} ${selectedYear} is locked. You cannot upload attendance while the month is locked.`
                  );
                  return;
                }
                setIsBulkImportOpen(true);
              }}
              disabled={(isLocked && !isSuperadmin) || isPayoutApproved}
              className={`gap-1.5 text-xs h-9 font-bold shadow-xs ${
                (isLocked && !isSuperadmin) || isPayoutApproved
                  ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                  : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white cursor-pointer"
              }`}
            >
              {isPayoutApproved ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-slate-400" /> Payout Finalized (Locked)
                </>
              ) : isLocked && !isSuperadmin ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-slate-400" /> Import Locked
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" /> Bulk Import Attendance
                </>
              )}
            </Button>
          )}

          {/* Lock / Unlock Month */}
          {!isLocked && !isPayoutApproved && canEdit && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => lockMutation.mutate()}
              disabled={lockMutation.isPending}
              className="text-xs h-9 border-slate-300 hover:bg-slate-100 font-semibold"
            >
              <Lock className="mr-1.5 h-3.5 w-3.5 text-slate-600" /> Lock Month
            </Button>
          )}

          {isLocked && !isPayoutApproved && isSuperadmin && (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setUnlockDialogOpen(true)}
              className="text-xs h-9 font-semibold"
            >
              <Unlock className="mr-1.5 h-3.5 w-3.5" /> Unlock Month
            </Button>
          )}

          {isPayoutApproved && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed">
              <Lock className="h-3.5 w-3.5 text-slate-400" /> Payout Approved (Immutable)
            </span>
          )}
        </div>
      </div>

      {/* Lock Alert Banner */}
      {isPayoutApproved ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100 text-red-800 shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <p className="font-bold text-sm text-red-950 flex items-center gap-2">
                Attendance Permanently Locked for {MONTH_NAMES[selectedMonthIndex]} {selectedYear}
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-red-200 text-red-900 uppercase">
                  Payout Approved
                </span>
              </p>
              <p className="text-red-800 mt-0.5">
                The payout batch for this month has already been approved and finalized. Unlocking and modifying attendance for this month is strictly disabled for all users and administrators.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={handleExportAttendanceReport}
            className="h-8 text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold shrink-0 shadow-xs"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Locked Report (CSV)
          </Button>
        </div>
      ) : isLocked ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 text-amber-800 shrink-0">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <p className="font-bold text-sm text-amber-950">
                Attendance Locked for {MONTH_NAMES[selectedMonthIndex]} {selectedYear}
              </p>
              <p className="text-amber-800 mt-0.5">
                This attendance sheet has been locked for payroll processing. Attendance uploads and updates for this month are disabled.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              onClick={handleExportAttendanceReport}
              className="h-8 text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-xs"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" /> Export Locked Report (CSV)
            </Button>
            {isSuperadmin && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs border-amber-400 bg-white hover:bg-amber-100 font-bold text-amber-900"
                onClick={() => setUnlockDialogOpen(true)}
              >
                Unlock Roster
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {/* Filter & Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
        {/* Vendor Selector */}
        <div className="flex items-center gap-2.5">
          <Building2 className="h-4 w-4 text-slate-500" />
          <Label className="text-xs font-bold text-slate-700 whitespace-nowrap">
            Client / Vendor:
          </Label>
          <Select value={selectedVendor} onValueChange={setSelectedVendor}>
            <SelectTrigger className="h-9 text-xs font-semibold w-64 bg-slate-50 border-slate-300">
              <SelectValue placeholder="Select Client / Vendor" />
            </SelectTrigger>
            <SelectContent>
              {vendors.map((v: any) => (
                <SelectItem key={v.id} value={v.id} className="text-xs">
                  {v.name} ({v.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Month & Year Selectors */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Label className="text-xs font-bold text-slate-700 whitespace-nowrap">
              Month &amp; Year:
            </Label>
            <Select
              value={String(selectedMonthIndex)}
              onValueChange={(v) => setSelectedMonthIndex(parseInt(v, 10))}
            >
              <SelectTrigger className="h-9 text-xs font-semibold w-36 bg-slate-50 border-slate-300">
                <SelectValue placeholder="Select Month" />
              </SelectTrigger>
              <SelectContent>
                {MONTH_NAMES.map((name, idx) => (
                  <SelectItem key={name} value={String(idx)} className="text-xs font-medium">
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={String(selectedYear)}
              onValueChange={(v) => setSelectedYear(parseInt(v, 10))}
            >
              <SelectTrigger className="h-9 text-xs font-semibold w-28 bg-slate-50 border-slate-300">
                <SelectValue placeholder="Select Year" />
              </SelectTrigger>
              <SelectContent>
                {[2023, 2024, 2025, 2026, 2027].map((y) => (
                  <SelectItem key={y} value={String(y)} className="text-xs font-medium">
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Total Staff</span>
            <Users className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{overallStats.totalEmployees}</p>
          <span className="text-[11px] text-slate-500">
            {overallStats.employeesWithRecords} with records imported
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Working Days</span>
            <CalendarCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{daysInSelectedMonth}</p>
          <span className="text-[11px] text-slate-500">
            {MONTH_NAMES[selectedMonthIndex]} {selectedYear}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Total Present</span>
            <UserCheck className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-emerald-600">{overallStats.totalPresent}</p>
          <span className="text-[11px] text-emerald-700 font-medium">
            Avg: {overallStats.avgPresent} days/emp
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Total Absent</span>
            <UserX className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-2xl font-bold text-rose-600">{overallStats.totalAbsent}</p>
          <span className="text-[11px] text-rose-700 font-medium">
            Avg: {overallStats.avgAbsent} days/emp
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs hover:border-slate-300 transition-all col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-medium">Attendance Rate</span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold text-indigo-600">{overallStats.complianceRate}%</p>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2">
            <div
              className="bg-indigo-600 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, parseFloat(overallStats.complianceRate))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Search & Records Count Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700">Display</span>
          <Select
            value={String(showCount)}
            onValueChange={(v) => setShowCount(parseInt(v, 10))}
          >
            <SelectTrigger className="h-8 w-20 text-xs bg-slate-50 border-slate-300 font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10" className="text-xs">10 rows</SelectItem>
              <SelectItem value="20" className="text-xs">20 rows</SelectItem>
              <SelectItem value="50" className="text-xs">50 rows</SelectItem>
              <SelectItem value="100" className="text-xs">100 rows</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-slate-500">
            of {filteredEmployees.length} staff member(s)
          </span>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            placeholder="Search by name, employee code, department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 text-xs bg-slate-50/70 border-slate-300 focus:bg-white"
          />
        </div>
      </div>

      {/* Main Clean Attendance Table (No Day-Wise Grid) */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/90 text-slate-800 border-b border-slate-200 font-bold text-[11px] uppercase tracking-wider">
              <th className="py-3.5 px-4 text-center w-12 border-r border-slate-200/80">Sr#</th>
              <th className="py-3.5 px-4 border-r border-slate-200/80">Employee Details</th>
              <th className="py-3.5 px-4 border-r border-slate-200/80">Department &amp; Designation</th>
              <th className="py-3.5 px-4 border-r border-slate-200/80 text-center">Contact</th>
              <th className="py-3.5 px-4 text-center border-r border-slate-200/80">Total Month Days</th>
              <th className="py-3.5 px-4 text-center border-r border-slate-200/80 bg-emerald-50/50 text-emerald-950 font-extrabold">
                Present Days
              </th>
              <th className="py-3.5 px-4 text-center border-r border-slate-200/80 bg-rose-50/50 text-rose-950 font-extrabold">
                Absent Days
              </th>
              <th className="py-3.5 px-4 text-center border-r border-slate-200/80">Attendance %</th>
              <th className="py-3.5 px-4 text-center border-r border-slate-200/80">Import Status</th>
              <th className="py-3.5 px-4 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredEmployees.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-14 text-center text-xs text-slate-500 bg-white">
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                    <div className="p-3 rounded-full bg-slate-100 text-slate-400 mb-3">
                      <Users className="h-6 w-6" />
                    </div>
                    <p className="font-bold text-slate-800 text-sm">No employees found</p>
                    <p className="text-slate-500 mt-1">
                      No staff members match the selected vendor entity or search criteria.
                    </p>
                  </div>
                </td>
              </tr>
            ) : overallStats.employeesWithRecords === 0 && !monthlyLoading ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-xs text-slate-500 bg-slate-50/40">
                  <div className="flex flex-col items-center justify-center max-w-md mx-auto p-4">
                    <div className="p-3.5 rounded-full bg-blue-100/70 text-blue-600 mb-3">
                      <FileSpreadsheet className="h-6 w-6" />
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      No Attendance Imported for {MONTH_NAMES[selectedMonthIndex]} {selectedYear}
                    </h3>
                    <p className="text-slate-500 text-xs mt-1 mb-4 leading-relaxed">
                      Download the pre-formatted CSV template, fill in present/absent days for your staff, and click bulk import to calculate attendance automatically.
                    </p>
                    <div className="flex items-center gap-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleDownloadTemplate}
                        className="gap-1.5 text-xs h-8 bg-white"
                      >
                        <Download className="h-3.5 w-3.5 text-emerald-600" /> Download Template
                      </Button>
                      {canEdit && !isLocked && (
                        <Button
                          size="sm"
                          onClick={() => setIsBulkImportOpen(true)}
                          className="gap-1.5 text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          <Upload className="h-3.5 w-3.5" /> Import Attendance CSV
                        </Button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              filteredEmployees.slice(0, showCount).map((emp: any, idx: number) => {
                const summary = employeeAttendanceSummary.get(emp.id);
                const hasImported = !!summary && summary.totalRecords > 0;
                const presentDays = hasImported ? summary.present : 0;
                const absentDays = hasImported ? summary.absent : daysInSelectedMonth;

                const totalEvaluatedDays = hasImported ? (presentDays + absentDays) : daysInSelectedMonth;
                const attendancePercentage =
                  totalEvaluatedDays > 0
                    ? Math.min(100, Math.round((presentDays / totalEvaluatedDays) * 100))
                    : 0;

                const initials = emp.full_name
                  .split(" ")
                  .map((n: string) => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();

                return (
                  <tr
                    key={emp.id}
                    className={`hover:bg-blue-50/30 transition-colors ${
                      idx % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                    }`}
                  >
                    {/* Sr# */}
                    <td className="py-3 px-4 text-center font-mono text-slate-400 font-semibold border-r border-slate-100">
                      {idx + 1}
                    </td>

                    {/* Employee Details */}
                    <td className="py-3 px-4 border-r border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-slate-800 to-blue-700 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                          {initials}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 tracking-tight text-xs">
                            {emp.full_name}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700">
                              {emp.employee_code || "NO CODE"}
                            </span>
                            {emp.father_spouse_name && (
                              <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                                S/O {emp.father_spouse_name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Department & Designation */}
                    <td className="py-3 px-4 border-r border-slate-100">
                      <p className="font-semibold text-slate-800 text-xs">
                        {emp.designation || "Staff"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {emp.department || "Operations"}
                      </p>
                    </td>

                    {/* Contact Number */}
                    <td className="py-3 px-4 text-center font-mono text-slate-600 text-xs border-r border-slate-100">
                      {emp.mobile || "—"}
                    </td>

                    {/* Total Month Days */}
                    <td className="py-3 px-4 text-center font-bold text-slate-800 border-r border-slate-100">
                      {daysInSelectedMonth} Days
                    </td>

                    {/* Calculated Total Present */}
                    <td className="py-3 px-4 text-center border-r border-slate-100 bg-emerald-50/20">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold shadow-2xs">
                        <UserCheck className="h-3 w-3 text-emerald-600" />
                        {presentDays} Days
                      </span>
                    </td>

                    {/* Calculated Total Absent */}
                    <td className="py-3 px-4 text-center border-r border-slate-100 bg-rose-50/20">
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold shadow-2xs">
                        <UserX className="h-3 w-3 text-rose-600" />
                        {absentDays} Days
                      </span>
                    </td>

                    {/* Attendance % */}
                    <td className="py-3 px-4 text-center border-r border-slate-100">
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={`text-xs font-bold ${
                            attendancePercentage >= 85
                              ? "text-emerald-700"
                              : attendancePercentage >= 70
                              ? "text-amber-700"
                              : "text-rose-700"
                          }`}
                        >
                          {attendancePercentage}%
                        </span>
                        <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${
                              attendancePercentage >= 85
                                ? "bg-emerald-500"
                                : attendancePercentage >= 70
                                ? "bg-amber-500"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${attendancePercentage}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Import Status */}
                    <td className="py-3 px-4 text-center border-r border-slate-100">
                      {hasImported ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          <CheckCircle2 className="h-3 w-3 text-blue-600" /> Synced
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-500">
                          <Clock className="h-3 w-3 text-slate-400" /> Pending Upload
                        </span>
                      )}
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-center">
                      <button
                        title="Print Monthly Attendance Slip"
                        onClick={() =>
                          setPrintSlipEmp({
                            ...emp,
                            presentDays,
                            absentDays,
                            totalDays: daysInSelectedMonth,
                            attendancePercentage,
                          })
                        }
                        className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bulk Import Dialog (Friendly CSV upload with automated calculation) */}
      <BulkImportDialog
        open={isBulkImportOpen}
        onOpenChange={setIsBulkImportOpen}
        title={`Bulk Import Attendance — ${MONTH_NAMES[selectedMonthIndex]} ${selectedYear}`}
        description="Upload CSV with employee codes and present days. The system automatically computes Present & Absent totals and updates the monthly roster. Re-uploading for the same month updates existing data."
        columns={attendanceColumns}
        onImport={handleBulkImportAttendance}
      />

      {/* Unlock Confirmation Dialog */}
      <Dialog open={unlockDialogOpen} onOpenChange={setUnlockDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <Unlock className="h-5 w-5" />
              Unlock Attendance Month
            </DialogTitle>
            <DialogDescription>
              Unlocking will allow attendance uploads and modifications for{" "}
              <strong>
                {MONTH_NAMES[selectedMonthIndex]} {selectedYear}
              </strong>
              . Please enter an audit reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Audit Unlock Reason *</Label>
              <Input
                placeholder="e.g. Authorized attendance correction per HR audit"
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUnlockDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!unlockReason.trim() || unlockMutation.isPending}
              onClick={() => unlockMutation.mutate()}
            >
              Confirm Unlock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Printable Statement Modal */}
      <Dialog open={!!printSlipEmp} onOpenChange={() => setPrintSlipEmp(null)}>
        <DialogContent className="max-w-xl p-6 bg-white">
          <div className="space-y-5" id="printable-attendance-statement">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/logo-icon.png"
                  alt="Tech Refresh Solution"
                  className="h-10 w-10 object-contain rounded-lg border border-slate-200 p-1"
                />
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Tech Refresh Solution
                  </h3>
                  <p className="text-xs text-slate-500">
                    Monthly Attendance &amp; Working Days Statement
                  </p>
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="font-bold uppercase text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded">
                  {MONTH_NAMES[selectedMonthIndex]} {selectedYear}
                </span>
              </div>
            </div>

            {printSlipEmp && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>
                    <span className="text-slate-500">Employee Name:</span>
                    <p className="font-bold text-slate-900 text-sm">{printSlipEmp.full_name}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Employee Code:</span>
                    <p className="font-mono font-bold text-slate-900 text-sm">
                      {printSlipEmp.employee_code || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Designation &amp; Dept:</span>
                    <p className="font-semibold text-slate-800">
                      {printSlipEmp.designation || "Staff"} • {printSlipEmp.department || "Operations"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Contact Number:</span>
                    <p className="font-mono text-slate-700">{printSlipEmp.mobile || "—"}</p>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2.5 text-center">
                  <div className="p-3 rounded-lg bg-slate-100/70 border border-slate-200">
                    <span className="text-[11px] text-slate-500 block">Total Days</span>
                    <span className="text-base font-bold text-slate-900">
                      {printSlipEmp.totalDays}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                    <span className="text-[11px] text-emerald-700 font-semibold block">Present</span>
                    <span className="text-base font-bold text-emerald-800">
                      {printSlipEmp.presentDays}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
                    <span className="text-[11px] text-rose-700 font-semibold block">Absent</span>
                    <span className="text-base font-bold text-rose-800">
                      {printSlipEmp.absentDays}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
                    <span className="text-[11px] text-blue-700 font-semibold block">Rate %</span>
                    <span className="text-base font-bold text-blue-800">
                      {printSlipEmp.attendancePercentage}%
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-3 border-t">
                  <p className="text-[11px] text-slate-400">
                    Generated on {format(new Date(), "dd-MM-yyyy HH:mm")}
                  </p>
                  <Button
                    size="sm"
                    onClick={() => window.print()}
                    className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print Statement
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
