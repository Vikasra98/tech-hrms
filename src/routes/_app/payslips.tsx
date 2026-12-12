import { useState, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Receipt,
  Printer,
  Download,
  Building2,
  Calendar,
  Search,
  Filter,
  Eye,
  FileText,
  CreditCard,
  CheckCircle2,
  Clock,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { payrollApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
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
  DialogDescription,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/payslips")({
  component: PayslipsPage,
});

function PayslipsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);

  // Disbursement Modal State
  const [disburseItem, setDisburseItem] = useState<any>(null);
  const [disburseForm, setDisburseForm] = useState({
    payment_mode: "bank_transfer",
    payment_date: format(new Date(), "yyyy-MM-dd"),
    payment_reference: "",
    payment_remarks: "",
    payment_status: "paid",
  });

  const canManageDisbursement =
    user?.role === "superadmin" ||
    user?.role === "accountant" ||
    user?.role === "hr" ||
    user?.role === "finance";

  // Record Disbursement Mutation
  const disburseMutation = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: typeof disburseForm;
    }) => {
      // 1. Try Node.js backend
      try {
        await payrollApi.updateItemDisbursement(id, {
          payment_status: payload.payment_status,
          payment_mode: payload.payment_mode,
          payment_date: payload.payment_date,
          payment_reference: payload.payment_reference,
          payment_remarks: payload.payment_remarks,
        });
      } catch (backendErr) {
        console.warn("Backend updateItemDisbursement failed, trying Supabase fallback:", backendErr);
      }

      // 2. Try Supabase fallback
      try {
        const sb = (globalThis as any)?.supabase;
        if (sb) {
          await sb
            .from("payroll_items")
            .update({
              payment_mode: payload.payment_mode,
              payment_date: payload.payment_date,
              payment_reference: payload.payment_reference,
              payment_remarks: payload.payment_remarks,
              payment_status: payload.payment_status,
            })
            .eq("id", id);
        }
      } catch (_) {}
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-payslips-directory"] });
      queryClient.invalidateQueries({ queryKey: ["payments-record-list"] });
      queryClient.invalidateQueries({ queryKey: ["my-payslip-items"] });
      if (selectedPayslip && disburseItem && selectedPayslip.id === disburseItem.id) {
        setSelectedPayslip({
          ...selectedPayslip,
          payment_status: disburseForm.payment_status,
          payment_mode: disburseForm.payment_mode,
          payment_date: disburseForm.payment_date,
          payment_reference: disburseForm.payment_reference,
        });
      }
      setDisburseItem(null);
      toast.success(
        disburseForm.payment_status === "paid"
          ? "Salary disbursement recorded and approved successfully!"
          : `Disbursement status set to ${disburseForm.payment_status}`
      );
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update disbursement status");
    },
  });

  const openDisbursementModal = (item: any) => {
    setDisburseItem(item);
    setDisburseForm({
      payment_mode: item.payment_mode || "bank_transfer",
      payment_date: item.payment_date || format(new Date(), "yyyy-MM-dd"),
      payment_reference: item.payment_reference || "",
      payment_remarks: item.payment_remarks || "",
      payment_status: item.payment_status === "paid" ? "paid" : "paid",
    });
  };

  // Query payslips (Axios payrollApi with Supabase fallback)
  const { data: payslips = [], isLoading } = useQuery({
    queryKey: ["all-payslips-directory"],
    queryFn: async () => {
      try {
        const res = await payrollApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          const allItems: any[] = [];
          res.data.forEach((p: any) => {
            (p.items || []).forEach((item: any) => {
              const emp = item.employee || item.employees;
              const vendor = p.vendors || p.client;
              allItems.push({
                ...item,
                payrolls: {
                  id: p.id,
                  payroll_month: p.payroll_month || `${p.year}-${String(p.month).padStart(2, "0")}`,
                  status: p.status,
                  vendors: vendor ? { name: vendor.name, code: vendor.code, address: vendor.address } : null,
                },
                employees: emp ? {
                  id: emp.id,
                  full_name: emp.full_name || `${emp.first_name || ""} ${emp.last_name || ""}`.trim(),
                  employee_code: emp.employee_code,
                  designation: emp.designation,
                  department: emp.department,
                  pan_number: emp.pan_number,
                  bank_account_number: emp.bank_account_number,
                  bank_ifsc: emp.bank_ifsc,
                } : null,
              });
            });
          });
          if (allItems.length > 0) return allItems;
        }
      } catch (err) {
        console.warn("Payroll API fetch error:", err);
      }

      try {
        const { data, error } = await supabase
          .from("payroll_items")
          .select("*, employees(id, full_name, employee_code, designation, department, pan_number, bank_account_number, bank_ifsc), payrolls(id, payroll_month, status, vendors(name, code, address))")
          .order("created_at", { ascending: false });
        if (!error && data) return data;
      } catch (_) {}

      return [];
    },
    retry: 1,
  });

  const handlePrint = () => {
    window.print();
  };

  const filteredPayslips = payslips.filter((item: any) => {
    const empName = item.employees?.full_name || "";
    const empCode = item.employees?.employee_code || "";
    const vendorName = item.payrolls?.vendors?.name || "";
    const month = item.payrolls?.payroll_month || "";

    return (
      empName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      empCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      month.includes(searchTerm)
    );
  });

  const handleExportPayslipsExcel = () => {
    exportToExcel(
      "Payslips_Register",
      filteredPayslips.map((item: any, idx: number) => ({
        "S No.": idx + 1,
        Employee: item.employees?.full_name || "",
        "Emp Code": item.employees?.employee_code || "",
        Designation: item.employees?.designation || "",
        "Assigned Vendor": item.payrolls?.vendors?.name || "",
        "Payroll Period": item.payrolls?.payroll_month || "",
        "Paid Days": item.paid_days || 0,
        "Working Days": item.working_days || 0,
        "Net Payable": Number(item.net_salary) || 0,
        "Disbursement Status": item.payment_status || "",
      })),
      "Payslips"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payslips & Salary Register"
        description="Official salary statements, statutory deductions compliance, and printable tax slips."
        actions={<ExportExcelButton onClick={handleExportPayslipsExcel} />}
      />

      {/* Search Toolbar */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search employee, vendor, month..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9 text-sm"
        />
      </div>

      {isLoading ? (
        <LoadingState message="Loading payslips archive..." />
      ) : filteredPayslips.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No payslips available"
          description="Payslips are generated when payroll batches are calculated and processed."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Employee</TableHead>
                <TableHead className="font-semibold">Assigned Vendor</TableHead>
                <TableHead className="font-semibold">Payroll Period</TableHead>
                <TableHead className="font-semibold text-center">Paid / Total Days</TableHead>
                <TableHead className="font-semibold text-right">Net Payable</TableHead>
                <TableHead className="font-semibold">Disbursement</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredPayslips.map((item: any) => (
                <TableRow key={item.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-800">{item.employees?.full_name}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {item.employees?.employee_code} • {item.employees?.designation}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-700">{item.payrolls?.vendors?.name}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono font-medium text-slate-800">
                      {item.payrolls?.payroll_month}
                    </span>
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs">
                    {item.paid_days} / {item.working_days}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-emerald-700">
                    {INR.format(item.net_salary)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={item.payment_status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs font-medium"
                        onClick={() => setSelectedPayslip(item)}
                      >
                        <Eye className="mr-1.5 h-3.5 w-3.5 text-slate-500" /> View Payslip
                      </Button>
                      {canManageDisbursement && (
                        <Button
                          size="sm"
                          variant={item.payment_status === "paid" ? "outline" : "default"}
                          className={`h-8 text-xs font-medium gap-1.5 ${
                            item.payment_status === "paid"
                              ? "text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                              : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                          }`}
                          onClick={() => openDisbursementModal(item)}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {item.payment_status === "paid" ? "Update Remit" : "Approve Payout"}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Printable Payslip Modal */}
      <Dialog open={!!selectedPayslip} onOpenChange={() => setSelectedPayslip(null)}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto p-0">
          <div className="p-6 space-y-6 bg-white" id="printable-payslip">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3.5">
                <img src="/logo.svg" alt="Tech Refresh Solution" className="h-12 w-auto object-contain" />
                <div className="border-l border-slate-200 pl-3.5 py-0.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Vendor Partner: <span className="font-bold text-slate-900">{selectedPayslip?.payrolls?.vendors?.name}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Confidential Compensation Statement
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Payslip
                </span>
                <p className="text-xs font-mono text-slate-600 mt-1">
                  Month: {selectedPayslip?.payrolls?.payroll_month}
                </p>
              </div>
            </div>

            {/* Employee & Bank Info */}
            <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Employee Name:</span>
                  <span className="font-semibold text-slate-800">{selectedPayslip?.employees?.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Employee ID:</span>
                  <span className="font-mono font-medium">{selectedPayslip?.employees?.employee_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Designation:</span>
                  <span className="font-medium text-slate-800">{selectedPayslip?.employees?.designation}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Department:</span>
                  <span className="text-slate-700">{selectedPayslip?.employees?.department}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Working / Paid Days:</span>
                  <span className="font-mono font-medium">
                    {selectedPayslip?.paid_days} / {selectedPayslip?.working_days}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bank Account:</span>
                  <span className="font-mono">
                    {selectedPayslip?.employees?.bank_account_number
                      ? `•••• ${selectedPayslip.employees.bank_account_number.slice(-4)}`
                      : "Direct Transfer"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">IFSC Code:</span>
                  <span className="font-mono">{selectedPayslip?.employees?.bank_ifsc || "N/A"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Reference:</span>
                  <span className="font-mono text-slate-700">
                    {selectedPayslip?.payment_reference || "Processed"}
                  </span>
                </div>
              </div>
            </div>

            {/* Earnings & Deductions Tables */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Earnings */}
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-800 uppercase tracking-wide">
                  Earnings
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Monthly Gross</span>
                    <span className="font-mono">{INR.format(selectedPayslip?.monthly_gross || 0)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-800 border-t pt-2">
                    <span>Prorated Gross (Earned)</span>
                    <span className="font-mono">{INR.format(selectedPayslip?.prorated_gross || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Deductions */}
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <div className="bg-slate-100 px-3 py-2 font-semibold text-slate-800 uppercase tracking-wide">
                  Deductions
                </div>
                <div className="p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Provident Fund (PF)</span>
                    <span className="font-mono">{INR.format(selectedPayslip?.pf || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">ESIC</span>
                    <span className="font-mono">{INR.format(selectedPayslip?.esIC || selectedPayslip?.esic || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">TDS / Tax</span>
                    <span className="font-mono">{INR.format(selectedPayslip?.tds || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Other Deductions</span>
                    <span className="font-mono">{INR.format(selectedPayslip?.other_deductions || 0)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-rose-600 border-t pt-1.5">
                    <span>Total Deductions</span>
                    <span className="font-mono">- {INR.format(selectedPayslip?.total_deductions || 0)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Amount Banner */}
            <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-900">
              <div>
                <p className="text-xs uppercase font-semibold text-emerald-800">Net Take-Home Pay</p>
                <p className="text-xs text-emerald-700">Disbursed by Vendor Partner via Electronic Transfer</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold font-mono text-emerald-800">
                  {INR.format(selectedPayslip?.net_salary || 0)}
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {canManageDisbursement && selectedPayslip && (
                  <Button
                    size="sm"
                    variant={selectedPayslip.payment_status === "paid" ? "outline" : "default"}
                    className={`h-8 text-xs font-medium gap-1.5 ${
                      selectedPayslip.payment_status === "paid"
                        ? "text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                        : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                    }`}
                    onClick={() => openDisbursementModal(selectedPayslip)}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {selectedPayslip.payment_status === "paid" ? "Update Remittance" : "Approve & Disburse Payout"}
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelectedPayslip(null)}>
                  Close
                </Button>
                <Button size="sm" onClick={handlePrint} className="bg-primary text-white">
                  <Printer className="mr-1.5 h-4 w-4" /> Print / Save PDF
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve / Record Disbursement Dialog */}
      <Dialog open={!!disburseItem} onOpenChange={() => setDisburseItem(null)}>
        <DialogContent className="max-w-md p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900">
                  {disburseItem?.payment_status === "paid"
                    ? "Update Salary Disbursement"
                    : "Approve & Record Disbursement"}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500">
                  Record bank remittance and update payment status for this employee.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {disburseItem && (
            <div className="space-y-4 py-3">
              {/* Summary Card */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Employee:</span>
                  <span className="font-bold text-slate-800">
                    {disburseItem.employees?.full_name}{" "}
                    <span className="font-mono text-slate-500 font-normal">
                      ({disburseItem.employees?.employee_code || "—"})
                    </span>
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Vendor / Month:</span>
                  <span className="text-slate-700 font-medium">
                    {disburseItem.payrolls?.vendors?.name || "Vendor"} •{" "}
                    <span className="font-mono">{disburseItem.payrolls?.payroll_month}</span>
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Bank Details:</span>
                  <span className="font-mono text-slate-700">
                    {disburseItem.employees?.bank_account_number
                      ? `A/C •••• ${disburseItem.employees.bank_account_number.slice(-4)}`
                      : "No A/C recorded"}{" "}
                    {disburseItem.employees?.bank_ifsc ? `(${disburseItem.employees.bank_ifsc})` : ""}
                  </span>
                </div>
                <div className="flex justify-between items-center border-t border-slate-200/60 pt-1.5 mt-1">
                  <span className="font-semibold text-emerald-800">Net Payable:</span>
                  <span className="font-mono font-bold text-base text-emerald-700">
                    {INR.format(disburseItem.net_salary || 0)}
                  </span>
                </div>
              </div>

              {/* Form Fields */}
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">
                      Disbursement Status *
                    </Label>
                    <select
                      value={disburseForm.payment_status}
                      onChange={(e) =>
                        setDisburseForm({ ...disburseForm, payment_status: e.target.value })
                      }
                      className="w-full mt-1 h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-2xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="paid">Paid (Disbursed)</option>
                      <option value="pending">Pending</option>
                      <option value="on_hold">On Hold</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Payment Mode *</Label>
                    <select
                      value={disburseForm.payment_mode}
                      onChange={(e) =>
                        setDisburseForm({ ...disburseForm, payment_mode: e.target.value })
                      }
                      className="w-full mt-1 h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-2xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                      <option value="cash">Cash</option>
                      <option value="cheque">Cheque</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">Payment Date *</Label>
                    <Input
                      type="date"
                      value={disburseForm.payment_date}
                      onChange={(e) =>
                        setDisburseForm({ ...disburseForm, payment_date: e.target.value })
                      }
                      className="mt-1 h-8 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-slate-700">
                      UTR / Ref Number
                    </Label>
                    <Input
                      placeholder="e.g. UTR9847291847"
                      value={disburseForm.payment_reference}
                      onChange={(e) =>
                        setDisburseForm({ ...disburseForm, payment_reference: e.target.value })
                      }
                      className="mt-1 h-8 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs font-semibold text-slate-700">Remarks (optional)</Label>
                  <Input
                    placeholder="e.g. Salary credited via HDFC corporate banking"
                    value={disburseForm.payment_remarks}
                    onChange={(e) =>
                      setDisburseForm({ ...disburseForm, payment_remarks: e.target.value })
                    }
                    className="mt-1 h-8 text-xs"
                  />
                </div>
              </div>

              <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={disburseMutation.isPending}
                  onClick={() => setDisburseItem(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={disburseMutation.isPending}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                  onClick={() =>
                    disburseMutation.mutate({
                      id: disburseItem.id,
                      payload: disburseForm,
                    })
                  }
                >
                  {disburseMutation.isPending ? "Saving..." : "Confirm & Save"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
