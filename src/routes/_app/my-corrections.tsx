import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Plus,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { correctionsApi, employeesApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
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

export const Route = createFileRoute("/_app/my-corrections")({
  component: MyCorrectionsPage,
});

function MyCorrectionsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);

  // Form State
  const [form, setForm] = useState({
    work_date: format(new Date(), "yyyy-MM-dd"),
    requested_status: "present",
    reason: "",
  });

  // Query own employee
  const { data: employee } = useQuery({
    queryKey: ["my-employee-profile-corr", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const res = await employeesApi.getAll();
      const list = res?.data || [];
      return list.find((e: any) => e.email === user?.email || e.id === user?.employeeId) || list[0] || null;
    },
    enabled: !!user,
  });

  // Query own correction requests
  const { data: corrections = [], isLoading } = useQuery({
    queryKey: ["my-corrections-list", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];
      try {
        const res = await correctionsApi.getAll({ employee_id: employee.id });
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch my corrections:", err);
        return [];
      }
    },
    enabled: !!employee?.id,
    retry: 1,
  });

  // Submit Mutation
  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!employee?.id || !employee?.vendor_id || !form.reason) {
        throw new Error("Date and reason are required");
      }
      await correctionsApi.create({
        employee_id: employee.id,
        vendor_id: employee.vendor_id || employee.client_id,
        work_date: form.work_date,
        requested_status: form.requested_status,
        reason: form.reason,
        status: "pending",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-corrections-list"] });
      setIsSubmitOpen(false);
      setForm({ ...form, reason: "" });
      toast.success("Attendance correction request submitted to HR");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to submit correction request");
    },
  });

  const handleExportMyCorrectionsExcel = () => {
    exportToExcel(
      "My_Attendance_Corrections",
      corrections.map((corr: any, idx: number) => ({
        "S No.": idx + 1,
        "Work Date": corr.work_date || "",
        "Requested Status": corr.requested_status || "",
        Reason: corr.reason || "",
        "HR Status": corr.status || "",
        "HR Remarks": corr.remarks || "",
      })),
      "My Corrections"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Correction Requests"
        description="Raise punch adjustments or missing shift corrections for HR review."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportMyCorrectionsExcel} />
            <Button size="sm" onClick={() => setIsSubmitOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Request Correction
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading your correction requests..." />
      ) : corrections.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No correction requests"
          description="If your attendance was marked incorrectly, you can submit a correction here."
          action={
            <Button size="sm" onClick={() => setIsSubmitOpen(true)}>
              Raise Correction
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Work Date</TableHead>
                <TableHead className="font-semibold">Requested Status</TableHead>
                <TableHead className="font-semibold">Reason Submitted</TableHead>
                <TableHead className="font-semibold">HR Status</TableHead>
                <TableHead className="text-right font-semibold">HR Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {corrections.map((corr: any) => (
                <TableRow key={corr.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {corr.work_date}
                    </span>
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
                    <span className="text-xs text-slate-500">{corr.remarks || "—"}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Submit Dialog */}
      <Dialog open={isSubmitOpen} onOpenChange={setIsSubmitOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request Attendance Correction</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Work Date *</Label>
              <Input
                type="date"
                value={form.work_date}
                onChange={(e) => setForm({ ...form, work_date: e.target.value })}
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Actual Status Claimed *</Label>
              <select
                value={form.requested_status}
                onChange={(e) => setForm({ ...form, requested_status: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="present">Present (Full Day)</option>
                <option value="half_day">Half Day</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Reason / Explanation *</Label>
              <Input
                placeholder="e.g. Biometric scanner offline at site or client site duty"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                required
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSubmitOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => submitMutation.mutate()}
              disabled={submitMutation.isPending || !form.reason}
            >
              {submitMutation.isPending ? "Submitting..." : "Send Request to HR"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
