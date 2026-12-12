import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarOff,
  Plus,
  Calendar,
  Clock,
  XCircle,
} from "lucide-react";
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
import { differenceInCalendarDays, parseISO, format } from "date-fns";
import { leavesApi, settingsApi } from "@/lib/api-client";

export const Route = createFileRoute("/_app/my-leave")({
  component: MyLeavePage,
});

function MyLeavePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isApplyOpen, setIsApplyOpen] = useState(false);

  // Form State
  const [form, setForm] = useState({
    leave_type: "Casual Leave",
    start_date: format(new Date(), "yyyy-MM-dd"),
    end_date: format(new Date(), "yyyy-MM-dd"),
    reason: "",
  });

  // Query own employee
  const { data: employee } = useQuery({
    queryKey: ["my-employee-profile-leave", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("employees")
        .select("id, vendor_id")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // Query leave policies for dropdown
  const { data: policies = [] } = useQuery({
    queryKey: ["leave-policies-dropdown"],
    queryFn: async () => {
      try {
        const res = await settingsApi.getLeavePolicies();
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch leave policies:", err);
        return [];
      }
    },
    retry: 1,
  });

  // Query own leave requests (Axios leavesApi)
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["my-leave-requests", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];
      const res = await leavesApi.getAll({ employee_id: employee.id });
      return res?.data || [];
    },
    enabled: !!employee?.id,
  });

  // Calculate days
  const days = Math.max(
    1,
    differenceInCalendarDays(parseISO(form.end_date || form.start_date), parseISO(form.start_date)) + 1
  );

  // Apply Leave Mutation
  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!employee?.id || !employee?.vendor_id || !form.reason) {
        throw new Error("Please complete the required fields");
      }

      await leavesApi.request({
        employee_id: employee.id,
        vendor_id: employee.vendor_id,
        leave_type: form.leave_type,
        start_date: form.start_date,
        end_date: form.end_date,
        days,
        reason: form.reason,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-leave-requests"] });
      setIsApplyOpen(false);
      setForm({ ...form, reason: "" });
      toast.success("Leave application submitted to HR");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to submit leave application");
    },
  });

  // Cancel Pending Leave Mutation
  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      await leavesApi.updateStatus(id, "cancelled");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-leave-requests"] });
      toast.success("Leave request cancelled");
    },
  });

  const handleExportMyLeaveExcel = () => {
    exportToExcel(
      "My_Leave_Applications",
      requests.map((req: any, idx: number) => ({
        "S No.": idx + 1,
        "Leave Type": req.leave_type || "",
        "Start Date": req.start_date || "",
        "End Date": req.end_date || "",
        Days: req.days || 0,
        Reason: req.reason || "",
        Status: req.status || "",
      })),
      "My Leaves"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Leave Applications"
        description="Submit time-off requests, track approval workflows, and review your balance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportMyLeaveExcel} />
            <Button size="sm" onClick={() => setIsApplyOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Apply for Leave
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading your leave applications..." />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          title="No leave requests"
          description="You haven't submitted any leave applications yet."
          action={
            <Button size="sm" onClick={() => setIsApplyOpen(true)}>
              Apply for Leave
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Leave Type</TableHead>
                <TableHead className="font-semibold">Duration (Dates)</TableHead>
                <TableHead className="font-semibold text-center">Days</TableHead>
                <TableHead className="font-semibold">Reason</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((req: any) => (
                <TableRow key={req.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <span className="font-semibold text-xs text-slate-800">{req.leave_type}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-600">
                      {req.start_date} → {req.end_date}
                    </span>
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs font-semibold text-slate-800">
                    {req.days}
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-slate-600 italic max-w-xs truncate">"{req.reason}"</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={req.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {req.status === "pending" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                        onClick={() => cancelMutation.mutate(req.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Apply for Leave</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Leave Type *</Label>
              <select
                value={form.leave_type}
                onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                {policies.length > 0 ? (
                  policies.map((p: any) => (
                    <option key={p.id} value={p.leave_type}>
                      {p.leave_type} ({p.annual_days} days/yr)
                    </option>
                  ))
                ) : (
                  <>
                    <option value="Casual Leave">Casual Leave</option>
                    <option value="Sick Leave">Sick Leave</option>
                    <option value="Privilege Leave">Privilege Leave</option>
                  </>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Start Date *</Label>
                <Input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="h-10 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date *</Label>
                <Input
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className="h-10 text-xs"
                />
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600 flex justify-between items-center">
              <span>Total Leave Duration:</span>
              <span className="font-bold text-slate-800">{days} Day(s)</span>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Reason for Leave *</Label>
              <Input
                placeholder="e.g. Family emergency, medical appointment, or personal visit"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                required
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsApplyOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => applyMutation.mutate()}
              disabled={applyMutation.isPending || !form.reason}
            >
              {applyMutation.isPending ? "Submitting..." : "Submit Application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
