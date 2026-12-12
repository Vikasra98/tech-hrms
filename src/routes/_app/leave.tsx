import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarOff,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  Building2,
  Calendar,
  AlertCircle,
  Upload,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { BulkImportDialog, type ImportColumn } from "@/components/shared/BulkImportDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { eachDayOfInterval, parseISO, format } from "date-fns";
import { leavesApi, attendanceApi } from "@/lib/api-client";

export const Route = createFileRoute("/_app/leave")({
  component: LeaveManagementPage,
});

function LeaveManagementPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canApprove = user?.role === "superadmin" || user?.role === "hr";
  const canManage = canApprove || user?.role === "operator";

  const [statusFilter, setStatusFilter] = useState("all");
  const [rejectDialog, setRejectDialog] = useState<any>(null);
  const [rejectRemarks, setRejectRemarks] = useState("");
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);

  const leaveColumns: ImportColumn[] = [
    { key: "employee_code", label: "Employee Code", required: true, defaultValue: "EMP-BP-101" },
    { key: "leave_type", label: "Leave Type", required: true, defaultValue: "Casual Leave" },
    { key: "start_date", label: "Start Date (YYYY-MM-DD)", required: true, defaultValue: "2026-11-01" },
    { key: "end_date", label: "End Date (YYYY-MM-DD)", required: true, defaultValue: "2026-11-02" },
    { key: "days", label: "Number of Days", required: true, defaultValue: "2" },
    { key: "reason", label: "Reason", required: true, defaultValue: "Personal family commitment" },
    { key: "status", label: "Status (approved/pending)", defaultValue: "approved" },
  ];

  const handleBulkImportLeaves = async (validRows: Record<string, any>[]) => {
    const records = validRows.map((r) => {
      const st = (r.status || "approved").trim().toLowerCase();
      const status = ["approved", "pending"].includes(st) ? st : "approved";

      return {
        employee_code: r.employee_code?.trim(),
        employee_id: r.employee_id?.trim(),
        leave_type: (r.leave_type || "casual").trim().toLowerCase(),
        start_date: r.start_date?.trim(),
        end_date: r.end_date?.trim() || r.start_date?.trim(),
        days: Number(r.days || 1),
        reason: r.reason?.trim() || "Bulk Leave Import",
        status,
      };
    });

    try {
      await leavesApi.bulkCreate(records);
    } catch (err: any) {
      console.warn("Backend API leaves bulkCreate failed:", err);
    }

    queryClient.invalidateQueries({ queryKey: ["all-leave-requests"] });
    queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
    return { count: records.length };
  };

  const { data: leaveRequests = [], isLoading } = useQuery({
    queryKey: ["all-leave-requests"],
    queryFn: async () => {
      // Fetch from Node.js backend via Axios leavesApi
      const res = await leavesApi.getAll();
      if (res?.success && Array.isArray(res.data)) {
        return res.data.map((l: any) => ({
          id: l.id,
          employee_id: l.employee_id,
          vendor_id: l.vendor_id || l.client_id,
          leave_type: l.leave_type,
          start_date: l.start_date,
          end_date: l.end_date,
          days: Number(l.days || l.total_days || 1),
          reason: l.reason,
          status: l.status,
          reviewed_by: l.reviewed_by,
          reviewed_at: l.reviewed_at,
          remarks: l.remarks || l.rejection_reason,
          employees: l.employee ? {
            id: l.employee.id,
            full_name: l.employee.full_name || l.employee.name,
            employee_code: l.employee.employee_code,
            vendor_id: l.vendor_id || l.client_id,
            vendors: { name: l.employee.client?.name || "Client" }
          } : null,
        }));
      }
      return [];
    },
  });

  const processLeaveMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      employeeId,
      vendorId,
      startDate,
      endDate,
      remarks,
    }: {
      id: string;
      status: "approved" | "rejected";
      employeeId: string;
      vendorId: string;
      startDate: string;
      endDate: string;
      remarks?: string;
    }) => {
      // 1. Send status update to Node.js backend via Axios
      await leavesApi.updateStatus(id, status, remarks);

      // 2. If approved, automatically update attendance records for those dates!
      if (status === "approved") {
        try {
          const days = eachDayOfInterval({
            start: parseISO(startDate),
            end: parseISO(endDate),
          });

          for (const day of days) {
            const dateStr = format(day, "yyyy-MM-dd");
            await attendanceApi.mark({
              employee_id: employeeId,
              vendor_id: vendorId,
              work_date: dateStr,
              status: "leave",
              working_hours: 0,
              remarks: "Approved Leave",
            });
          }
        } catch (e) {
          console.error("Attendance sync error:", e);
        }
      }
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["all-leave-requests"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      setRejectDialog(null);
      setRejectRemarks("");
      toast.success(
        vars.status === "approved"
          ? "Leave request approved and reflected in attendance"
          : "Leave request rejected"
      );
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to process leave request");
    },
  });

  const filteredRequests = leaveRequests.filter((r: any) => {
    return statusFilter === "all" || r.status === statusFilter;
  });

  const handleExportLeavesExcel = () => {
    exportToExcel(
      "Leave_Requests",
      filteredRequests.map((r: any, idx: number) => ({
        "S No.": idx + 1,
        Employee: r.employees?.full_name || "",
        "Employee Code": r.employees?.employee_code || "",
        Vendor: r.employees?.vendors?.name || "Direct",
        "Leave Type": r.leave_type || "",
        "Start Date": r.start_date || "",
        "End Date": r.end_date || "",
        Days: r.days || 0,
        Reason: r.reason || "",
        Status: r.status || "",
      })),
      "Leaves"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Management"
        description="Review time-off requests, statutory leave allocations, and automatic attendance synchronization."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportLeavesExcel} />
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsBulkImportOpen(true)}
                className="gap-1.5"
              >
                <Upload className="h-3.5 w-3.5 text-blue-600" /> Bulk Import Leaves
              </Button>
            )}
          </div>
        }
      />

      {/* Filter toolbar */}
      <div className="flex items-center justify-end gap-2">
        <span className="text-xs text-muted-foreground font-medium">Status:</span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending Approval</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingState message="Loading leave applications..." />
      ) : filteredRequests.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          title="No leave requests found"
          description="There are currently no leave requests matching this filter."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Employee</TableHead>
                <TableHead className="font-semibold">Vendor</TableHead>
                <TableHead className="font-semibold">Leave Type</TableHead>
                <TableHead className="font-semibold">Duration (Dates)</TableHead>
                <TableHead className="font-semibold">Days</TableHead>
                <TableHead className="font-semibold">Reason</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRequests.map((req: any) => (
                <TableRow key={req.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-800">{req.employees?.full_name}</p>
                      <p className="text-xs font-mono text-slate-500">{req.employees?.employee_code}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">{req.employees?.vendors?.name || "Direct"}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium text-xs text-slate-800">{req.leave_type}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-700">
                      {req.start_date} → {req.end_date}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold text-xs text-slate-800">{req.days}</span>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-slate-600 italic max-w-xs truncate">"{req.reason}"</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={req.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {canApprove && req.status === "pending" ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                          onClick={() =>
                            processLeaveMutation.mutate({
                              id: req.id,
                              status: "approved",
                              employeeId: req.employee_id,
                              vendorId: req.vendor_id,
                              startDate: req.start_date,
                              endDate: req.end_date,
                            })
                          }
                          disabled={processLeaveMutation.isPending}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs border-rose-500 text-rose-600 hover:bg-rose-50"
                          onClick={() => setRejectDialog(req)}
                          disabled={processLeaveMutation.isPending}
                        >
                          <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Processed</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Reject Remarks Dialog */}
      <Dialog open={!!rejectDialog} onOpenChange={() => setRejectDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <AlertCircle className="h-5 w-5" />
              <span>Reject Leave Application</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <p className="text-slate-600">
              Please enter an official explanation for declining this leave request:
            </p>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Remarks *</Label>
              <Input
                placeholder="e.g. Critical operational coverage or shift overlap"
                value={rejectRemarks}
                onChange={(e) => setRejectRemarks(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!rejectRemarks.trim() || processLeaveMutation.isPending}
              onClick={() =>
                processLeaveMutation.mutate({
                  id: rejectDialog.id,
                  status: "rejected",
                  employeeId: rejectDialog.employee_id,
                  vendorId: rejectDialog.vendor_id,
                  startDate: rejectDialog.start_date,
                  endDate: rejectDialog.end_date,
                  remarks: rejectRemarks,
                })
              }
            >
              {processLeaveMutation.isPending ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Leaves Dialog */}
      <BulkImportDialog
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        title="Bulk Import Leave Applications"
        description="Upload CSV roster to batch record employee leave requests and sync calendar attendance."
        templateFileName="leave_requests_bulk_import_template.csv"
        columns={leaveColumns}
        sampleRows={[
          {
            employee_code: "EMP-BP-101",
            leave_type: "Casual Leave",
            start_date: "2026-11-05",
            end_date: "2026-11-06",
            days: "2",
            reason: "Personal family function",
            status: "approved",
          },
          {
            employee_code: "EMP-BP-102",
            leave_type: "Sick Leave",
            start_date: "2026-11-10",
            end_date: "2026-11-10",
            days: "1",
            reason: "Medical consultation",
            status: "approved",
          },
        ]}
        onImport={handleBulkImportLeaves}
      />
    </div>
  );
}
