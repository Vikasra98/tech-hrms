import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmployeeAttendanceCalendarView } from "./EmployeeAttendanceCalendarView";

interface EmployeeAttendanceCalendarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: any | null;
  employees: any[];
  initialYear: number;
  initialMonthIndex: number; // 0 to 11
  vendorId: string;
  isLocked?: boolean;
  onSaved?: () => void;
}

export function EmployeeAttendanceCalendarDialog({
  open,
  onOpenChange,
  employee,
  employees,
  initialYear,
  initialMonthIndex,
  vendorId,
  isLocked = false,
  onSaved,
}: EmployeeAttendanceCalendarDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden rounded-xl border border-slate-200 shadow-2xl bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-white">
          <DialogTitle className="text-xl font-bold tracking-tight text-slate-800">
            Employee Attendance
          </DialogTitle>
        </div>

        <div className="p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
          <EmployeeAttendanceCalendarView
            employees={employees}
            defaultEmployeeId={employee?.id}
            initialYear={initialYear}
            initialMonthIndex={initialMonthIndex}
            vendorId={vendorId}
            isLocked={isLocked}
            canEdit={true}
            onSaveSuccess={() => {
              onSaved?.();
              onOpenChange(false);
            }}
            onCancel={() => onOpenChange(false)}
            showCancelButton={true}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
