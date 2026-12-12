import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Wallet,
  Building2,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  FileSpreadsheet,
  Eye,
  Plus,
  Send,
  Lock,
  Upload,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { BulkImportDialog, type ImportColumn } from "@/components/shared/BulkImportDialog";
import { INR } from "@/lib/constants";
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
import { format, startOfMonth } from "date-fns";
import { payrollApi, clientsApi, attendanceLocksApi } from "@/lib/api-client";
import { getClients } from "@/lib/client-project-pnl-store";

export const Route = createFileRoute("/_app/payroll")({
  component: PayrollPage,
});

function PayrollPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperadmin = user?.role === "superadmin";
  const isAccountant = user?.role === "accountant";

  const [selectedVendor, setSelectedVendor] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<string>(format(new Date(), "yyyy-MM"));
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [workingDays, setWorkingDays] = useState(26);
  const [viewPayroll, setViewPayroll] = useState<any>(null);
  const [rejectionModal, setRejectionModal] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);

  const canManage = isAccountant || isSuperadmin || user?.role === "operator";

  const payrollColumns: ImportColumn[] = [
    { key: "employee_code", label: "Employee Code", required: true, defaultValue: "EMP-BP-101" },
    { key: "payroll_month", label: "Payroll Month (YYYY-MM)", required: true, defaultValue: selectedMonth },
    { key: "working_days", label: "Working Days", required: true, defaultValue: "26" },
    { key: "paid_days", label: "Paid Days", required: true, defaultValue: "26" },
    { key: "monthly_gross", label: "Monthly Gross (₹)", required: true, defaultValue: "45000" },
    { key: "pf", label: "PF Deduction (₹)", defaultValue: "1800" },
    { key: "esic", label: "ESIC Deduction (₹)", defaultValue: "350" },
    { key: "tds", label: "TDS / Tax (₹)", defaultValue: "500" },
    { key: "other_deductions", label: "Other Deductions (₹)", defaultValue: "0" },
    { key: "net_salary", label: "Net Payable Salary (₹)", defaultValue: "42350" },
  ];

  const handleBulkImportPayroll = async (validRows: Record<string, any>[]) => {
    const items = validRows.map((r) => {
      const wDays = Number(r.working_days || 26);
      const pDays = Number(r.paid_days || wDays);
      const gross = Number(r.monthly_gross || 0);
      const pfVal = Number(r.pf || 0);
      const esicVal = Number(r.esic || 0);
      const tdsVal = Number(r.tds || 0);
      const otherDedVal = Number(r.other_deductions || 0);
      const totDed = pfVal + esicVal + tdsVal + otherDedVal;
      const net = r.net_salary ? Number(r.net_salary) : Math.max(0, gross - totDed);

      return {
        employee_code: r.employee_code?.trim(),
        employee_id: r.employee_id?.trim(),
        payroll_month: (r.payroll_month || selectedMonth).trim(),
        working_days: wDays,
        paid_days: pDays,
        monthly_gross: gross,
        gross_salary: gross,
        pf: pfVal,
        epf_employee: pfVal,
        esic: esicVal,
        esic_employee: esicVal,
        tds: tdsVal,
        other_deductions: otherDedVal,
        total_deductions: totDed,
        net_salary: net,
        payment_status: "pending",
      };
    });

    try {
      await payrollApi.bulkCreate(items);
    } catch (err: any) {
      console.warn("Backend API payroll bulkCreate failed:", err);
    }

    queryClient.invalidateQueries({ queryKey: ["payrolls-list"] });
    return { count: items.length };
  };

  const monthDate = `${selectedMonth}-01`;

  // Query vendors (Axios clientsApi)
  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-list-payroll"],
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

  // Query payrolls (Axios payrollApi)
  const { data: payrolls = [], isLoading: payrollsLoading } = useQuery({
    queryKey: ["payrolls-list"],
    queryFn: async () => {
      const res = await payrollApi.getAll();
      if (res?.success && Array.isArray(res.data)) {
        return res.data.map((p: any) => ({
          id: p.id,
          vendor_id: p.vendor_id || p.client_id,
          payroll_month: p.payroll_month || `${p.year}-${String(p.month).padStart(2, "0")}-01`,
          working_days: Number(p.working_days) || 26,
          status: p.status,
          vendors: p.vendors || (p.client ? { id: p.client.id, name: p.client.name, code: p.client.code } : null),
          payroll_items: p.items ? p.items.map((i: any) => ({
            id: i.id,
            net_salary: Number(i.net_salary) || 0
          })) : [],
        }));
      }
      return [];
    },
  });

  // Query attendance lock status for chosen vendor & month
  const { data: lockStatus } = useQuery({
    queryKey: ["attendance-lock-for-payroll", selectedVendor, monthDate],
    queryFn: async () => {
      if (!selectedVendor) return null;
      try {
        const res = await attendanceLocksApi.getStatus({ vendor_id: selectedVendor, month: monthDate });
        const locks = res?.data || [];
        return locks.find((l: any) => l.vendor_id === selectedVendor || l.client_id === selectedVendor) || null;
      } catch (err) {
        console.warn("Failed to fetch lock status for payroll:", err);
        return null;
      }
    },
    enabled: !!selectedVendor,
    retry: 1,
  });

  const isAttendanceLocked = lockStatus?.is_locked ?? false;

  // Query payroll items for viewed payroll
  const { data: payrollItems = [], isLoading: itemsLoading } = useQuery({
    queryKey: ["payroll-items-detail", viewPayroll?.id],
    queryFn: async () => {
      if (!viewPayroll?.id) return [];
      const res = await payrollApi.getAll();
      const current = (res?.data || []).find((p: any) => p.id === viewPayroll.id);
      return current?.items || [];
    },
    enabled: !!viewPayroll?.id,
  });

  // Generate Payroll Mutation (Accountant)
  const generateMutation = useMutation({
    mutationFn: async () => {
      const [yearStr, monthStr] = selectedMonth.split("-");
      await payrollApi.generate({
        client_id: selectedVendor,
        vendor_id: selectedVendor,
        month: parseInt(monthStr, 10),
        year: parseInt(yearStr, 10),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payrolls-list"] });
      setIsGenerateOpen(false);
      toast.success("Payroll draft generated successfully for review");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to generate payroll");
    },
  });

  // Submit Payroll Mutation (Accountant)
  const submitMutation = useMutation({
    mutationFn: async (payrollId: string) => {
      await payrollApi.updateStatus(payrollId, "submitted");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payrolls-list"] });
      toast.success("Payroll submitted for Superadmin approval");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to submit payroll");
    },
  });

  // Superadmin Approval Mutation
  const approveMutation = useMutation({
    mutationFn: async (payrollId: string) => {
      if (!isSuperadmin) throw new Error("Only Superadmin can approve payroll");
      await payrollApi.updateStatus(payrollId, "approved");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payrolls-list"] });
      toast.success("Payroll approved. Accountant can now record payments.");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to approve payroll");
    },
  });

  // Superadmin Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: async () => {
      if (!isSuperadmin) throw new Error("Only Superadmin can reject payroll");
      if (!rejectionModal?.id) return;
      await payrollApi.updateStatus(rejectionModal.id, "rejected");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payrolls-list"] });
      setRejectionModal(null);
      setRejectionReason("");
      toast.success("Payroll returned to Accountant for correction");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to reject payroll");
    },
  });

  const handleExportPayrollsExcel = () => {
    exportToExcel(
      "Payroll_Batches",
      payrolls.map((payroll: any, idx: number) => {
        const totalPayout = (payroll.payroll_items || []).reduce(
          (sum: number, item: any) => sum + (Number(item.net_salary) || 0),
          0
        );
        const count = payroll.payroll_items?.[0]?.count || payroll.payroll_items?.length || 0;
        return {
          "S No.": idx + 1,
          Vendor: payroll.vendors?.name || "",
          "Vendor Code": payroll.vendors?.code || "",
          "Payroll Month": payroll.payroll_month || "",
          Employees: count,
          "Total Net Payout": totalPayout,
          "Approval Status": payroll.status || "",
          "Rejection Reason": payroll.rejection_reason || "",
        };
      }),
      "Payrolls"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll Processing"
        description="Vendor-wise salary computation, locked attendance reconciliation, and management sign-off."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportPayrollsExcel} />
            {canManage && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBulkImportOpen(true)}
                  className="gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5 text-blue-600" /> Bulk Import
                </Button>
                {(isAccountant || isSuperadmin) && (
                  <Button onClick={() => setIsGenerateOpen(true)} size="sm">
                    <Plus className="mr-1.5 h-4 w-4" /> Run Payroll Generation
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {/* Payrolls List Table */}
      {payrollsLoading ? (
        <LoadingState message="Loading payroll batches..." />
      ) : payrolls.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No payrolls processed yet"
          description="Ensure attendance is locked for the target month before running payroll generation."
          action={
            (isAccountant || isSuperadmin) ? (
              <Button onClick={() => setIsGenerateOpen(true)} size="sm">
                Generate First Payroll
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Vendor</TableHead>
                <TableHead className="font-semibold">Payroll Month</TableHead>
                <TableHead className="font-semibold text-center">Employees</TableHead>
                <TableHead className="font-semibold text-right">Total Net Payout</TableHead>
                <TableHead className="font-semibold">Approval Status</TableHead>
                <TableHead className="text-right font-semibold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payrolls.map((payroll: any) => {
                const totalPayout = (payroll.payroll_items || []).reduce(
                  (sum: number, item: any) => sum + (Number(item.net_salary) || 0),
                  0
                );
                const count = payroll.payroll_items?.[0]?.count || payroll.payroll_items?.length || 0;

                return (
                  <TableRow key={payroll.id} className="hover:bg-slate-50/50">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Building2 className="h-4 w-4 text-primary" />
                        <div>
                          <p className="font-semibold text-slate-800">{payroll.vendors?.name}</p>
                          <p className="text-xs text-slate-500 font-mono">{payroll.vendors?.code}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono font-medium text-slate-800">
                        {payroll.payroll_month}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="inline-flex items-center justify-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {count} Staff
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-slate-800">
                      {INR.format(totalPayout)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={payroll.status} />
                      {payroll.rejection_reason && (
                        <p className="mt-0.5 text-[10px] text-rose-600 italic">
                          "{payroll.rejection_reason}"
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs"
                          onClick={() => setViewPayroll(payroll)}
                        >
                          <Eye className="mr-1 h-3.5 w-3.5 text-slate-500" /> View Register
                        </Button>

                        {/* Accountant Submit Action */}
                        {(isAccountant || isSuperadmin) &&
                          (payroll.status === "draft" || payroll.status === "rejected") && (
                            <Button
                              size="sm"
                              className="h-8 text-xs bg-slate-800 hover:bg-slate-900"
                              onClick={() => submitMutation.mutate(payroll.id)}
                              disabled={submitMutation.isPending}
                            >
                              <Send className="mr-1 h-3.5 w-3.5" /> Submit for Approval
                            </Button>
                          )}

                        {/* Superadmin Approve/Reject Action */}
                        {isSuperadmin && payroll.status === "submitted" && (
                          <>
                            <Button
                              size="sm"
                              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
                              onClick={() => approveMutation.mutate(payroll.id)}
                              disabled={approveMutation.isPending}
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs border-rose-500 text-rose-600 hover:bg-rose-50"
                              onClick={() => setRejectionModal(payroll)}
                              disabled={rejectMutation.isPending}
                            >
                              <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Generate Payroll Dialog */}
      <Dialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Vendor Payroll</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Vendor *</Label>
              <select
                value={selectedVendor}
                onChange={(e) => setSelectedVendor(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                {vendors.map((v: any) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Payroll Month *</Label>
              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-10 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Standard Working Days in Month</Label>
              <Input
                type="number"
                value={workingDays}
                onChange={(e) => setWorkingDays(Number(e.target.value))}
                className="h-10 text-xs"
              />
            </div>

            {/* Attendance Lock Warning / Status */}
            <div
              className={`rounded-lg p-3 text-xs flex items-start gap-2.5 ${
                isAttendanceLocked
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {isAttendanceLocked ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  <div>
                    <p className="font-semibold">Attendance is locked for this month.</p>
                    <p className="text-[11px] text-emerald-700">
                      HR has finalized the attendance records. Ready for salary computation.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <p className="font-semibold">Attendance not yet locked.</p>
                    <p className="text-[11px] text-amber-700">
                      Attendance for this vendor and month must be reviewed and locked on the Attendance page before payroll can be generated.
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsGenerateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending || !selectedVendor || !isAttendanceLocked}
            >
              {generateMutation.isPending ? "Calculating..." : "Compute Payroll"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rejection Remarks Modal */}
      <Dialog open={!!rejectionModal} onOpenChange={() => setRejectionModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
              <span>Reject Payroll Batch</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <p className="text-slate-600">
              Please enter the reason for rejecting this payroll batch. It will be returned to the Accountant for adjustments:
            </p>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Rejection Explanation *</Label>
              <Input
                placeholder="e.g. Unreconciled overtime or incorrect deduction rates"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectionModal(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
              onClick={() => rejectMutation.mutate()}
            >
              {rejectMutation.isPending ? "Rejecting..." : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Payroll Register Drawer */}
      <Dialog open={!!viewPayroll} onOpenChange={() => setViewPayroll(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <div>
                <span>Payroll Register: {viewPayroll?.vendors?.name}</span>
                <span className="ml-2 text-xs text-muted-foreground font-mono">
                  Month: {viewPayroll?.payroll_month}
                </span>
              </div>
              <StatusBadge status={viewPayroll?.status} />
            </DialogTitle>
          </DialogHeader>

          {itemsLoading ? (
            <LoadingState message="Loading payroll line items..." />
          ) : (
            <div className="space-y-4 py-2">
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/75 text-xs">
                      <TableHead>Employee</TableHead>
                      <TableHead className="text-center">Paid / Total Days</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                      <TableHead className="text-right">Prorated Gross</TableHead>
                      <TableHead className="text-right">Deductions</TableHead>
                      <TableHead className="text-right">Net Payable</TableHead>
                      <TableHead className="text-center">Disbursement</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payrollItems.map((item: any) => (
                      <TableRow key={item.id} className="text-xs">
                        <TableCell>
                          <p className="font-semibold text-slate-800">{item.employees?.full_name}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {item.employees?.employee_code}
                          </p>
                        </TableCell>
                        <TableCell className="text-center font-mono">
                          {item.paid_days} / {item.working_days}
                        </TableCell>
                        <TableCell className="text-right font-mono text-slate-600">
                          {INR.format(item.monthly_gross)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-slate-800 font-semibold">
                          {INR.format(item.prorated_gross)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-rose-600">
                          - {INR.format(item.total_deductions)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-emerald-700 bg-emerald-50/30">
                          {INR.format(item.net_salary)}
                        </TableCell>
                        <TableCell className="text-center">
                          <StatusBadge status={item.payment_status} className="text-[10px]" />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Import Payroll Dialog */}
      <BulkImportDialog
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        title="Bulk Import Payroll Data"
        description="Upload CSV spreadsheet to batch import employee payroll disbursement items."
        templateFileName="payroll_bulk_import_template.csv"
        columns={payrollColumns}
        sampleRows={[
          {
            employee_code: "EMP-BP-101",
            payroll_month: selectedMonth,
            working_days: "26",
            paid_days: "26",
            monthly_gross: "45000",
            pf: "1800",
            esic: "350",
            tds: "500",
            other_deductions: "0",
            net_salary: "42350",
          },
          {
            employee_code: "EMP-BP-102",
            payroll_month: selectedMonth,
            working_days: "26",
            paid_days: "24",
            monthly_gross: "35000",
            pf: "1800",
            esic: "260",
            tds: "0",
            other_deductions: "0",
            net_salary: "30247",
          },
        ]}
        onImport={handleBulkImportPayroll}
      />
    </div>
  );
}
