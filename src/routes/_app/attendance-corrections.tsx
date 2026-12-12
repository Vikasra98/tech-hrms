import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  CheckCircle2,
  XCircle,
  Building2,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { correctionsApi, attendanceApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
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
import { format } from "date-fns";

export const Route = createFileRoute("/_app/attendance-corrections")({
  component: AttendanceCorrectionsPage,
});

function AttendanceCorrectionsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canApprove = user?.role === "superadmin" || user?.role === "hr";

  const [statusFilter, setStatusFilter] = useState("all");
  const [rejectDialog, setRejectDialog] = useState<any>(null);
  const [rejectRemarks, setRejectRemarks] = useState("");

  const { data: corrections = [], isLoading } = useQuery({
    queryKey: ["attendance-corrections-list"],
    queryFn: async () => {
      try {
        const res = await correctionsApi.getAll();
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch attendance corrections:", err);
        return [];
      }
    },
    retry: 1,
  });

  const processMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      employeeId,
      vendorId,
      workDate,
      requestedStatus,
      remarks,
    }: {
      id: string;
      status: "approved" | "rejected";
      employeeId: string;
      vendorId: string;
      workDate: string;
      requestedStatus: string;
      remarks?: string;
    }) => {
      // 1. Update correction request via API
      await correctionsApi.review(id, { status, remarks });

      // 2. If approved, update attendance record via API
      if (status === "approved") {
        await attendanceApi.mark({
          employee_id: employeeId,
          vendor_id: vendorId,
          work_date: workDate,
          status: requestedStatus,
          working_hours: requestedStatus === "present" ? 8 : requestedStatus === "half_day" ? 4 : 0,
          remarks: "Correction approved",
        });
      }
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["attendance-corrections-list"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-records"] });
      queryClient.invalidateQueries({ queryKey: ["all-payslips-directory"] });
      queryClient.invalidateQueries({ queryKey: ["payroll-batches"] });
      queryClient.invalidateQueries({ queryKey: ["payroll-items"] });
      setRejectDialog(null);
      setRejectRemarks("");
      toast.success(
        vars.status === "approved"
          ? "Correction approved and attendance updated"
          : "Correction request rejected"
      );
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to process correction");
    },
  });

  const filteredCorrections = corrections.filter((c: any) => {
    return statusFilter === "all" || c.status === statusFilter;
  });

  const handleExportCorrectionsExcel = () => {
    exportToExcel(
      "Attendance_Corrections",
      filteredCorrections.map((corr: any, idx: number) => ({
        "S No.": idx + 1,
        Employee: corr.employees?.full_name || "",
        "Employee Code": corr.employees?.employee_code || "",
        Vendor: corr.employees?.vendors?.name || "Direct",
        "Work Date": corr.work_date || "",
        "Requested Status": corr.requested_status || "",
        Reason: corr.reason || "",
        Status: corr.status || "",
      })),
      "Corrections"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Correction Requests"
        description="Review time-tracking correction submissions raised by employees."
        actions={<ExportExcelButton onClick={handleExportCorrectionsExcel} />}
      />

      {/* Filter toolbar */}
      <div className="flex items-center justify-end gap-2">
        <span className="text-xs text-muted-foreground font-medium">Status:</span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
        >
          <option value="all">All Requests</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingState message="Loading correction requests..." />
      ) : filteredCorrections.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No correction requests"
          description="There are currently no attendance correction submissions."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Employee</TableHead>
                <TableHead className="font-semibold">Vendor</TableHead>
                <TableHead className="font-semibold">Work Date</TableHead>
                <TableHead className="font-semibold">Requested Status</TableHead>
                <TableHead className="font-semibold">Reason</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCorrections.map((corr: any) => (
                <TableRow key={corr.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-800">{corr.employees?.full_name}</p>
                      <p className="text-xs font-mono text-slate-500">{corr.employees?.employee_code}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">{corr.employees?.vendors?.name || "Direct"}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono font-medium text-slate-800">{corr.work_date}</span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={corr.requested_status} />
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-slate-600 italic max-w-xs truncate">"{corr.reason}"</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={corr.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {canApprove && corr.status === "pending" ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                          onClick={() =>
                            processMutation.mutate({
                              id: corr.id,
                              status: "approved",
                              employeeId: corr.employee_id,
                              vendorId: corr.vendor_id,
                              workDate: corr.work_date,
                              requestedStatus: corr.requested_status,
                            })
                          }
                          disabled={processMutation.isPending}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs border-rose-500 text-rose-600 hover:bg-rose-50"
                          onClick={() => setRejectDialog(corr)}
                          disabled={processMutation.isPending}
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
              <span>Reject Attendance Correction</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <p className="text-slate-600">
              Please enter a brief remark explaining why the correction request is rejected:
            </p>
            <div className="space-y-1">
              <Label className="text-xs">Remarks *</Label>
              <Input
                placeholder="e.g. Biometric log contradicts entry or insufficient reason"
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
              disabled={!rejectRemarks.trim() || processMutation.isPending}
              onClick={() =>
                processMutation.mutate({
                  id: rejectDialog.id,
                  status: "rejected",
                  employeeId: rejectDialog.employee_id,
                  vendorId: rejectDialog.vendor_id,
                  workDate: rejectDialog.work_date,
                  requestedStatus: rejectDialog.requested_status,
                  remarks: rejectRemarks,
                })
              }
            >
              {processMutation.isPending ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
