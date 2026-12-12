import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Receipt,
  Printer,
  Calendar,
  Eye,
  Building2,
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
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_app/my-payslips")({
  component: MyPayslipsPage,
});

function MyPayslipsPage() {
  const { user } = useAuth();
  const [selectedSlip, setSelectedSlip] = useState<any>(null);

  // Query own employee
  const { data: employee } = useQuery({
    queryKey: ["my-employee-profile-slips", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("employees")
        .select("id, full_name, employee_code, designation, department, pan_number, bank_account_number, bank_ifsc")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // Query own payslip items (Axios payrollApi with Supabase fallback)
  const { data: payslips = [], isLoading } = useQuery({
    queryKey: ["my-payslip-items", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];
      try {
        const res = await payrollApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          const myItems: any[] = [];
          res.data.forEach((p: any) => {
            (p.items || []).forEach((item: any) => {
              if (item.employee_id === employee.id) {
                myItems.push({
                  ...item,
                  payrolls: {
                    id: p.id,
                    payroll_month: p.payroll_month || `${p.year}-${String(p.month).padStart(2, "0")}`,
                    status: p.status,
                    vendors: p.client ? { name: p.client.name } : null,
                  },
                });
              }
            });
          });
          if (myItems.length > 0) return myItems;
        }
      } catch {
        // Backend offline
      }

      const { data, error } = await supabase
        .from("payroll_items")
        .select("*, payrolls(id, payroll_month, status, vendors(name))")
        .eq("employee_id", employee.id)
        .order("id", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!employee?.id,
  });

  const handlePrint = () => {
    window.print();
  };

  const handleExportMyPayslipsExcel = () => {
    exportToExcel(
      "My_Payslips",
      payslips.map((slip: any, idx: number) => ({
        "S No.": idx + 1,
        "Payroll Month": slip.payrolls?.payroll_month || "",
        Vendor: slip.payrolls?.vendors?.name || "",
        "Paid Days": slip.paid_days || 0,
        "Working Days": slip.working_days || 0,
        "Net Take-Home": Number(slip.net_salary) || 0,
        "Payment Status": slip.payment_status || "",
      })),
      "My Payslips"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Payslips & Tax Documents"
        description="Review your monthly compensation statements, gross earnings, and tax deduction receipts."
        actions={<ExportExcelButton onClick={handleExportMyPayslipsExcel} />}
      />

      {isLoading ? (
        <LoadingState message="Loading your payslips..." />
      ) : payslips.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No payslips generated yet"
          description="Your payslips will be available once the vendor payroll has been approved and finalized."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Payroll Month</TableHead>
                <TableHead className="font-semibold">Disbursing Vendor</TableHead>
                <TableHead className="font-semibold text-center">Paid / Total Days</TableHead>
                <TableHead className="font-semibold text-right">Net Take-Home</TableHead>
                <TableHead className="font-semibold">Payment Status</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payslips.map((slip: any) => (
                <TableRow key={slip.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {slip.payrolls?.payroll_month}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-700">{slip.payrolls?.vendors?.name}</span>
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs">
                    {slip.paid_days} / {slip.working_days}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-emerald-700">
                    {INR.format(slip.net_salary)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={slip.payment_status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => setSelectedSlip(slip)}
                    >
                      <Eye className="mr-1.5 h-3.5 w-3.5 text-slate-500" /> View Payslip
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Printable Payslip Dialog */}
      <Dialog open={!!selectedSlip} onOpenChange={() => setSelectedSlip(null)}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto p-0">
          <div className="p-6 space-y-6 bg-white" id="printable-employee-slip">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3.5">
                <img src="/logo.svg" alt="Tech Refresh Solution" className="h-11 w-auto object-contain" />
                <div className="border-l border-slate-200 pl-3.5 py-0.5">
                  <p className="text-xs font-semibold text-slate-700">
                    Vendor Partner: <span className="font-bold text-slate-900">{selectedSlip?.payrolls?.vendors?.name}</span>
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
                  Month: {selectedSlip?.payrolls?.payroll_month}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 text-xs">
              <div className="space-y-1">
                <p>
                  <span className="text-slate-500">Employee Name: </span>
                  <span className="font-semibold text-slate-800">{employee?.full_name}</span>
                </p>
                <p>
                  <span className="text-slate-500">Employee Code: </span>
                  <span className="font-mono font-medium">{employee?.employee_code}</span>
                </p>
                <p>
                  <span className="text-slate-500">Designation: </span>
                  <span className="font-medium text-slate-800">{employee?.designation}</span>
                </p>
              </div>
              <div className="space-y-1">
                <p>
                  <span className="text-slate-500">Working / Paid Days: </span>
                  <span className="font-mono font-medium">
                    {selectedSlip?.paid_days} / {selectedSlip?.working_days}
                  </span>
                </p>
                <p>
                  <span className="text-slate-500">Bank Account: </span>
                  <span className="font-mono">
                    {employee?.bank_account_number
                      ? `•••• ${employee.bank_account_number.slice(-4)}`
                      : "Direct Deposit"}
                  </span>
                </p>
                <p>
                  <span className="text-slate-500">Payment Ref: </span>
                  <span className="font-mono text-slate-700">
                    {selectedSlip?.payment_reference || "Processed"}
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold uppercase text-slate-800">Earnings</p>
                <div className="flex justify-between">
                  <span>Earned Gross:</span>
                  <span className="font-mono">{INR.format(selectedSlip?.prorated_gross || 0)}</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold uppercase text-slate-800">Deductions</p>
                <div className="flex justify-between">
                  <span>PF:</span>
                  <span className="font-mono">{INR.format(selectedSlip?.pf || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>ESIC:</span>
                  <span className="font-mono">{INR.format(selectedSlip?.esic || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>TDS / Tax:</span>
                  <span className="font-mono">{INR.format(selectedSlip?.tds || 0)}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-600 border-t pt-1">
                  <span>Total Deductions:</span>
                  <span className="font-mono">- {INR.format(selectedSlip?.total_deductions || 0)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-900">
              <div>
                <p className="text-xs uppercase font-semibold text-emerald-800">Net Take-Home Pay</p>
                <p className="text-xs text-emerald-700">Disbursed by partner vendor</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold font-mono text-emerald-800">
                  {INR.format(selectedSlip?.net_salary || 0)}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="outline" size="sm" onClick={() => setSelectedSlip(null)}>
                Close
              </Button>
              <Button size="sm" onClick={handlePrint}>
                <Printer className="mr-1.5 h-4 w-4" /> Print / Save PDF
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
