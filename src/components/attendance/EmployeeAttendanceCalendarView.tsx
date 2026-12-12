import React, { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  UserCheck,
  UserX,
  Save,
  X,
  ArrowRight,
  Clock,
  Calendar as CalendarIcon,
} from "lucide-react";
import { attendanceApi } from "@/lib/api-client";
import { toast } from "sonner";

export interface EmployeeAttendanceCalendarViewProps {
  employees: any[];
  defaultEmployeeId?: string;
  initialYear?: number;
  initialMonthIndex?: number; // 0 to 11
  vendorId?: string;
  isLocked?: boolean;
  canEdit?: boolean;
  onSaveSuccess?: () => void;
  onCancel?: () => void;
  showCancelButton?: boolean;
}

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

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function EmployeeAttendanceCalendarView({
  employees,
  defaultEmployeeId,
  initialYear = new Date().getFullYear(),
  initialMonthIndex = new Date().getMonth(),
  vendorId,
  isLocked = false,
  canEdit = true,
  onSaveSuccess,
  onCancel,
  showCancelButton = true,
}: EmployeeAttendanceCalendarViewProps) {
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    defaultEmployeeId || (employees.length > 0 ? employees[0].id : "")
  );
  const [year, setYear] = useState<number>(initialYear);
  const [monthIndex, setMonthIndex] = useState<number>(initialMonthIndex);
  const [overtimeHours, setOvertimeHours] = useState<string>("0");
  const [dayStatusMap, setDayStatusMap] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync if defaultEmployeeId or employees changes
  useEffect(() => {
    if (defaultEmployeeId) {
      setSelectedEmpId(defaultEmployeeId);
    } else if (employees.length > 0 && !selectedEmpId) {
      setSelectedEmpId(employees[0].id);
    }
  }, [defaultEmployeeId, employees]);

  // Load employee's monthly attendance
  const loadMonthData = async (targetEmpId: string, targetYear: number, targetMonth: number) => {
    if (!targetEmpId) return;
    setLoading(true);
    try {
      const monthStr = String(targetMonth + 1).padStart(2, "0");
      const startDate = `${targetYear}-${monthStr}-01`;
      const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
      const endDate = `${targetYear}-${monthStr}-${String(daysInMonth).padStart(2, "0")}`;

      const res = await attendanceApi.getAll({
        employee_id: targetEmpId,
        start_date: startDate,
        end_date: endDate,
      });
      const data = res?.data || [];

      const newMap: Record<number, boolean> = {};
      let totalOt = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        newMap[d] = false;
      }

      (data || []).forEach((row) => {
        const parts = row.work_date.split("-");
        const dayStr = parts.length >= 3 ? parts[2] : "0";
        const d = parseInt(dayStr, 10);
        if (row.status === "present" || row.status === "half_day") {
          newMap[d] = true;
        }
        if (row.working_hours && row.working_hours > 8) {
          totalOt += row.working_hours - 8;
        }
      });

      setDayStatusMap(newMap);
      setOvertimeHours(String(totalOt));
    } catch (err: any) {
      toast.error(err.message || "Failed to load employee monthly attendance");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedEmpId) {
      loadMonthData(selectedEmpId, year, monthIndex);
    }
  }, [selectedEmpId, year, monthIndex]);

  // Days count in current month
  const daysInMonth = useMemo(() => {
    return new Date(year, monthIndex + 1, 0).getDate();
  }, [year, monthIndex]);

  // Day of week of 1st day of month (0 = Sun .. 6 = Sat)
  const firstDayOfWeek = useMemo(() => {
    return new Date(year, monthIndex, 1).getDay();
  }, [year, monthIndex]);

  // Toggle single day
  const toggleDay = (day: number) => {
    if (!canEdit || isLocked) return;
    setDayStatusMap((prev) => ({
      ...prev,
      [day]: !prev[day],
    }));
  };

  // Select All days as Present
  const handleSelectAll = () => {
    if (!canEdit || isLocked) return;
    const next: Record<number, boolean> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      next[d] = true;
    }
    setDayStatusMap(next);
  };

  // Invert Selection
  const handleInvertSelection = () => {
    if (!canEdit || isLocked) return;
    const next: Record<number, boolean> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      next[d] = !dayStatusMap[d];
    }
    setDayStatusMap(next);
  };

  // Calculations for totals
  const totalPresent = useMemo(() => {
    let count = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (dayStatusMap[d]) count++;
    }
    return count;
  }, [daysInMonth, dayStatusMap]);

  const totalAbsents = Math.max(0, daysInMonth - totalPresent);

  // Selected employee object
  const currentEmp = useMemo(() => {
    return employees.find((e) => e.id === selectedEmpId);
  }, [employees, selectedEmpId]);

  // Save changes
  const handleSave = async () => {
    if (isLocked) {
      toast.error("This month's attendance is locked.");
      return;
    }
    if (!selectedEmpId) return;

    setSaving(true);
    try {
      const monthStr = String(monthIndex + 1).padStart(2, "0");
      const otPerDay = Math.max(0, parseFloat(overtimeHours) || 0) / Math.max(1, totalPresent);
      const targetVendorId = vendorId || currentEmp?.vendor_id;

      if (!targetVendorId) {
        throw new Error("Vendor ID is missing for this employee.");
      }

      const records = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const isPres = !!dayStatusMap[d];
        const dayStr = String(d).padStart(2, "0");
        const workDate = `${year}-${monthStr}-${dayStr}`;

        records.push({
          employee_id: selectedEmpId,
          vendor_id: targetVendorId,
          work_date: workDate,
          status: isPres ? "present" : "absent",
          check_in: isPres ? "09:00:00" : null,
          check_out: isPres ? "18:00:00" : null,
          working_hours: isPres ? Math.round((8 + otPerDay) * 10) / 10 : 0,
          remarks: isPres ? "Marked via Employee Attendance Grid" : "Absent",
          updated_at: new Date().toISOString(),
        });
      }

      // Bulk save via API
      await attendanceApi.bulkMark(records);

      toast.success(
        `Saved attendance for ${currentEmp?.full_name || "Employee"}: ${totalPresent} Present, ${totalAbsents} Absent.`
      );
      onSaveSuccess?.();
    } catch (err: any) {
      toast.error(err.message || "Failed to save monthly attendance");
    } finally {
      setSaving(false);
    }
  };

  // Calendar cells matrix: aligned to 7 columns (Sun to Sat)
  const calendarCells = useMemo(() => {
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [firstDayOfWeek, daysInMonth]);

  const rowsCount = Math.ceil(calendarCells.length / 7);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
      {/* Top Form Controls: Employee Name*, Select Year*, Select Month*, [Go] Button */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-6 space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">
            Employee Name<span className="text-rose-500">*</span>
          </Label>
          <Select value={selectedEmpId} onValueChange={setSelectedEmpId}>
            <SelectTrigger className="h-10 text-xs font-medium bg-white border-slate-300">
              <SelectValue placeholder="Select Employee" />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {employees.map((emp) => {
                const father = emp.father_spouse_name ? ` ${emp.father_spouse_name}` : "";
                const code = emp.employee_code ? ` (${emp.employee_code})` : "";
                const label = `${emp.full_name}${code}${father}`;
                return (
                  <SelectItem key={emp.id} value={emp.id} className="text-xs">
                    {label}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">
            Select Year<span className="text-rose-500">*</span>
          </Label>
          <Input
            type="number"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value, 10) || year)}
            className="h-10 text-xs font-medium text-center bg-white border-slate-300"
          />
        </div>

        <div className="md:col-span-3 space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700">
            Select Month<span className="text-rose-500">*</span>
          </Label>
          <Select
            value={String(monthIndex)}
            onValueChange={(val) => setMonthIndex(parseInt(val, 10))}
          >
            <SelectTrigger className="h-10 text-xs font-medium bg-white border-slate-300">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTH_NAMES.map((name, idx) => (
                <SelectItem key={name} value={String(idx)} className="text-xs">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-1">
          <Button
            type="button"
            onClick={() => loadMonthData(selectedEmpId, year, monthIndex)}
            disabled={loading || !selectedEmpId}
            className="h-10 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs px-2"
          >
            <ArrowRight className="h-4 w-4 mr-0.5" /> Go
          </Button>
        </div>
      </div>

      {/* Subheader & Selection Controls (DAYS with divider) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold uppercase tracking-wider text-slate-800">
            DAYS
          </h4>
          <div className="flex items-center gap-6 text-xs text-slate-700 font-medium">
            <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-900">
              <Checkbox
                checked={totalPresent === daysInMonth && daysInMonth > 0}
                onCheckedChange={handleSelectAll}
                disabled={!canEdit || isLocked}
              />
              <span>Select All</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-900">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleInvertSelection}
                disabled={!canEdit || isLocked}
                className="h-6 text-xs p-0 text-slate-600 hover:text-slate-900"
              >
                Invert Selection
              </Button>
            </label>
          </div>
        </div>
        <hr className="border-t border-slate-200" />
      </div>

      {/* Calendar Grid Table matching Image pixel-for-pixel */}
      <div className="border border-slate-400/90 rounded-md overflow-hidden bg-white shadow-xs">
        <table className="w-full border-collapse text-center">
          <thead>
            <tr className="border-b border-slate-400/90 bg-slate-50/60 text-xs font-bold text-slate-900">
              {WEEK_DAYS.map((w, idx) => (
                <th
                  key={w}
                  className="py-3 px-2 border-r border-slate-400/90 last:border-r-0"
                >
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rowsCount }).map((_, rIdx) => (
              <tr key={rIdx} className="border-b border-slate-400/90 last:border-b-0">
                {Array.from({ length: 7 }).map((_, cIdx) => {
                  const dayNum = calendarCells[rIdx * 7 + cIdx];
                  if (!dayNum) {
                    return (
                      <td
                        key={cIdx}
                        className="h-14 border-r border-slate-400/90 last:border-r-0 bg-slate-50/30"
                      />
                    );
                  }

                  const isPres = !!dayStatusMap[dayNum];

                  return (
                    <td
                      key={cIdx}
                      onClick={() => toggleDay(dayNum)}
                      className={`h-14 p-2 border-r border-slate-400/90 last:border-r-0 cursor-pointer select-none transition-colors ${
                        isPres
                          ? "bg-emerald-50/40 hover:bg-emerald-100/50"
                          : "bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-center gap-2 h-full">
                        <Checkbox
                          checked={isPres}
                          onCheckedChange={() => toggleDay(dayNum)}
                          onClick={(e) => e.stopPropagation()}
                          disabled={!canEdit || isLocked}
                          className="h-4 w-4 border-slate-400 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 rounded"
                        />
                        <span
                          className={`text-base font-bold tracking-tight ${
                            isPres ? "text-emerald-700" : "text-slate-800"
                          }`}
                        >
                          {String(dayNum).padStart(2, "0")}
                        </span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Totals & Overtime Input */}
      <div className="space-y-4 pt-1">
        <div className="flex flex-wrap items-center justify-between text-sm font-semibold">
          <div className="flex items-center gap-2 text-rose-600 font-bold">
            <UserX className="h-4 w-4" />
            <span>
              Total Absents :{" "}
              <span className="text-base font-extrabold text-rose-700">
                {totalAbsents}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-emerald-600 font-bold">
            <UserCheck className="h-4 w-4" />
            <span>
              Total Present :{" "}
              <span className="text-base font-extrabold text-emerald-700">
                {totalPresent}
              </span>
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-600">
            Over Time
          </Label>
          <Input
            type="number"
            min="0"
            step="0.5"
            value={overtimeHours}
            onChange={(e) => setOvertimeHours(e.target.value)}
            disabled={!canEdit || isLocked}
            className="h-10 text-xs font-semibold bg-white border-slate-300 w-56"
            placeholder="0"
          />
        </div>
      </div>

      {/* Bottom Action Buttons (Save Blue & Cancel Red) */}
      {canEdit && (
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || loading || isLocked}
            className="bg-sky-500 hover:bg-sky-600 text-white font-semibold text-xs px-5 h-9 shadow-xs"
          >
            <Save className="h-3.5 w-3.5 mr-1.5" /> Save
          </Button>
          {showCancelButton && (
            <Button
              type="button"
              variant="destructive"
              onClick={onCancel}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs px-4 h-9 shadow-xs"
            >
              <X className="h-3.5 w-3.5 mr-1.5" /> Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
