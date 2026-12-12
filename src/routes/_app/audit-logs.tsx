import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  ShieldCheck,
  Search,
  Filter,
  Eye,
  Calendar,
  User,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Input } from "@/components/ui/input";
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
import { format } from "date-fns";

export const Route = createFileRoute("/_app/audit-logs")({
  component: AuditLogsPage,
});

function AuditLogsPage() {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLog, setSelectedLog] = useState<any>(null);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["audit-logs-superadmin"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*, profiles(full_name, email)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: user?.role === "superadmin",
  });

  if (user?.role !== "superadmin") {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Access Restricted"
        description="The audit log is restricted to the Superadmin role for security and governance."
      />
    );
  }

  const filteredLogs = logs.filter((log: any) => {
    const action = log.action || "";
    const entity = log.entity_type || "";
    const user = log.profiles?.full_name || "";
    const remarks = log.remarks || "";

    return (
      action.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entity.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      remarks.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const handleExportLogsExcel = () => {
    exportToExcel(
      "System_Audit_Logs",
      filteredLogs.map((log: any, idx: number) => ({
        "S No.": idx + 1,
        Timestamp: log.created_at ? format(new Date(log.created_at), "yyyy-MM-dd HH:mm:ss") : "",
        "Performed By": log.profiles?.full_name || "System",
        Action: log.action || "",
        "Entity Type": log.entity_type || "",
        Remarks: log.remarks || "",
      })),
      "Audit Logs"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Audit & Security Logs"
        description="Immutable governance log capturing administrative interventions, vendor allocations, and payroll sign-offs."
        actions={<ExportExcelButton onClick={handleExportLogsExcel} />}
      />

      {/* Search Bar */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search action, entity type, performed by..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9 text-sm"
        />
      </div>

      {isLoading ? (
        <LoadingState message="Loading security audit records..." />
      ) : filteredLogs.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No audit entries"
          description="System actions will be recorded here automatically."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Timestamp</TableHead>
                <TableHead className="font-semibold">Performed By</TableHead>
                <TableHead className="font-semibold">Action</TableHead>
                <TableHead className="font-semibold">Entity Type</TableHead>
                <TableHead className="font-semibold">Remarks / Context</TableHead>
                <TableHead className="text-right font-semibold">Inspect</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLogs.map((log: any) => (
                <TableRow key={log.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <span className="text-xs font-mono text-slate-600">
                      {format(new Date(log.created_at), "yyyy-MM-dd HH:mm:ss")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-xs text-slate-800">
                      {log.profiles?.full_name || "System"}
                    </p>
                    <p className="text-[10px] text-slate-400">{log.profiles?.email || ""}</p>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold text-xs uppercase tracking-wide text-slate-800">
                      {log.action}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={log.entity_type} />
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-slate-600 truncate max-w-xs">
                      {log.remarks || "Standard administrative execution"}
                    </p>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs"
                      onClick={() => setSelectedLog(log)}
                    >
                      <Eye className="h-4 w-4 text-slate-500" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Inspect Audit Detail Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Audit Record Inspection</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4 py-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-3 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Action:</span>
                  <span className="font-bold text-slate-900 uppercase">{selectedLog.action}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Target Entity:</span>
                  <span className="font-medium text-slate-800">{selectedLog.entity_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Performed By:</span>
                  <span className="font-medium text-slate-800">
                    {selectedLog.profiles?.full_name || "System Automated"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Timestamp:</span>
                  <span className="font-mono text-slate-700">
                    {format(new Date(selectedLog.created_at), "PPpp")}
                  </span>
                </div>
              </div>

              {selectedLog.remarks && (
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="font-semibold text-slate-800 mb-1">Remarks</p>
                  <p className="text-slate-600">{selectedLog.remarks}</p>
                </div>
              )}

              {selectedLog.after_value && (
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="font-semibold text-slate-800 mb-1">Payload Snapshot (Masked)</p>
                  <pre className="overflow-x-auto rounded bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-400">
                    {JSON.stringify(selectedLog.after_value, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
