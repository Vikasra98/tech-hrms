import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  XCircle,
  Building2,
  Eye,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { payrollApi } from "@/lib/api-client";

export const Route = createFileRoute("/_app/payroll-approvals")({
  component: PayrollApprovalsPage,
});

function PayrollApprovalsPage() {
  const { user } = useAuth();

  const { data: payrolls = [], isLoading } = useQuery({
    queryKey: ["payroll-approvals-status-list"],
    queryFn: async () => {
      try {
        const res = await payrollApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data.map((p: any) => ({
            id: p.id,
            payroll_month: p.payroll_month || `${p.year}-${String(p.month).padStart(2, "0")}-01`,
            status: p.status,
            submitted_at: p.submitted_at || p.created_at,
            rejection_reason: p.rejection_reason,
            vendors: p.client ? { name: p.client.name, code: p.client.code } : null,
          }));
        }
      } catch {
        // Backend offline
      }

      const { data, error } = await supabase
        .from("payrolls")
        .select("*, vendors(name, code), profiles(full_name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const handleExportApprovalsExcel = () => {
    exportToExcel(
      "Payroll_Approvals",
      payrolls.map((p: any, idx: number) => ({
        "S No.": idx + 1,
        Vendor: p.vendors?.name || "",
        "Vendor Code": p.vendors?.code || "",
        Month: p.payroll_month || "",
        "Submitted Date": p.submitted_at ? format(new Date(p.submitted_at), "dd MMM yyyy") : "Draft",
        Status: p.status || "",
        "Decision Details": p.rejection_reason || "",
      })),
      "Payroll Approvals"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payroll Approvals Status"
        description="Monitor submitted payroll batches and management sign-off decisions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportApprovalsExcel} />
            <Button asChild size="sm">
              <Link to="/payroll">
                Go to Payroll Processing <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading approval records..." />
      ) : payrolls.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No payroll approval records"
          description="Submitted payroll batches will be tracked here."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Vendor</TableHead>
                <TableHead className="font-semibold">Month</TableHead>
                <TableHead className="font-semibold">Submitted Date</TableHead>
                <TableHead className="font-semibold">Approval Status</TableHead>
                <TableHead className="font-semibold">Decision Details</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payrolls.map((p: any) => (
                <TableRow key={p.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <p className="font-semibold text-slate-800 text-xs">{p.vendors?.name}</p>
                    <p className="text-[10px] font-mono text-slate-500">{p.vendors?.code}</p>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {p.payroll_month}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">
                      {p.submitted_at ? format(new Date(p.submitted_at), "dd MMM yyyy") : "Draft"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell>
                    {p.status === "approved" ? (
                      <span className="text-xs text-emerald-600 font-medium">
                        Approved by Superadmin
                      </span>
                    ) : p.status === "rejected" ? (
                      <span className="text-xs text-rose-600 italic">"{p.rejection_reason}"</span>
                    ) : p.status === "submitted" ? (
                      <span className="text-xs text-amber-600 font-medium">Pending Review</span>
                    ) : (
                      <span className="text-xs text-slate-400">Not Submitted</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                      <Link to="/payroll">Review Batch</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
