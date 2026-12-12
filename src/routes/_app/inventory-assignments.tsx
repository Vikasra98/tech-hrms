import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PackageCheck,
  Plus,
  Search,
  Filter,
  RotateCcw,
  Building2,
  Calendar,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { inventoryApi, clientsApi, employeesApi } from "@/lib/api-client";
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

export const Route = createFileRoute("/_app/inventory-assignments")({
  component: InventoryAssignmentsPage,
});

function InventoryAssignmentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.role === "superadmin" || user?.role === "hr" || user?.role === "operator";

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [returnDialog, setReturnDialog] = useState<any>(null);
  const [returnCondition, setReturnCondition] = useState("good");

  // Issue Form State
  const [issueForm, setIssueForm] = useState({
    vendor_id: "",
    employee_id: "",
    item_id: "",
    quantity: 1,
    issue_date: format(new Date(), "yyyy-MM-dd"),
    acknowledgement: "Received in good working condition.",
  });

  // Query assignments
  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ["inventory-assignments-list"],
    queryFn: async () => {
      const res = await inventoryApi.getAssignments();
      return res?.data || [];
    },
  });

  // Query vendors
  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-assign-list"],
    queryFn: async () => {
      const res = await clientsApi.getAll();
      return res?.data || [];
    },
  });

  // Query employees for selected vendor
  const { data: vendorEmployees = [] } = useQuery({
    queryKey: ["employees-for-assign", issueForm.vendor_id],
    queryFn: async () => {
      if (!issueForm.vendor_id) return [];
      const res = await employeesApi.getAll({ vendor_id: issueForm.vendor_id });
      return res?.data || [];
    },
    enabled: !!issueForm.vendor_id,
  });

  // Query available inventory items
  const { data: availableItems = [] } = useQuery({
    queryKey: ["available-inventory-items"],
    queryFn: async () => {
      const res = await inventoryApi.getAll();
      return (res?.data || []).filter((i: any) => Number(i.available_quantity) > 0);
    },
  });

  // Issue Mutation
  const issueMutation = useMutation({
    mutationFn: async () => {
      if (!issueForm.vendor_id || !issueForm.employee_id || !issueForm.item_id) {
        throw new Error("Vendor, employee, and asset selection are mandatory");
      }
      await inventoryApi.assign({
        vendor_id: issueForm.vendor_id,
        employee_id: issueForm.employee_id,
        item_id: issueForm.item_id,
        quantity: issueForm.quantity,
        issue_date: issueForm.issue_date,
        acknowledgement: issueForm.acknowledgement,
        status: "issued",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-assignments-list"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-items-list"] });
      queryClient.invalidateQueries({ queryKey: ["available-inventory-items"] });
      setIsIssueOpen(false);
      toast.success("Asset successfully issued to employee");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to issue asset");
    },
  });

  // Return Mutation
  const returnMutation = useMutation({
    mutationFn: async ({ id, condition }: { id: string; condition: string }) => {
      await inventoryApi.returnItem(id, { return_condition: condition });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-assignments-list"] });
      queryClient.invalidateQueries({ queryKey: ["inventory-items-list"] });
      queryClient.invalidateQueries({ queryKey: ["available-inventory-items"] });
      setReturnDialog(null);
      toast.success("Asset returned and stock restored");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to record return");
    },
  });

  const filteredAssignments = assignments.filter((a: any) => {
    const empName = a.employees?.full_name || "";
    const empCode = a.employees?.employee_code || "";
    const itemName = a.inventory_items?.item_name || "";
    const serial = a.inventory_items?.serial_number || "";

    const matchesSearch =
      empName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      empCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      serial.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === "all" || a.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const handleExportAssignmentsExcel = () => {
    exportToExcel(
      "Asset_Assignments",
      filteredAssignments.map((assign: any, idx: number) => ({
        "S No.": idx + 1,
        Employee: assign.employees?.full_name || "",
        "Emp Code": assign.employees?.employee_code || "",
        Vendor: assign.employees?.vendors?.name || "Direct",
        "Asset Name": assign.inventory_items?.item_name || "",
        Category: assign.inventory_items?.category || "",
        "Serial / Tag": assign.inventory_items?.serial_number || "",
        "Issue Date": assign.issue_date || "",
        "Return Date": assign.return_date || "",
        "Custody Status": assign.status || "",
      })),
      "Assignments"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asset Custody & Assignments"
        description="Allocate company equipment to personnel, record custody handovers, and clear inventory on exit."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportAssignmentsExcel} />
            {canManage && (
              <Button onClick={() => setIsIssueOpen(true)} size="sm">
                <Plus className="mr-1.5 h-4 w-4" /> Issue Asset to Employee
              </Button>
            )}
          </div>
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search employee, asset name, serial..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium">Custody Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
          >
            <option value="all">All Assignments</option>
            <option value="issued">Currently Issued (Active)</option>
            <option value="returned">Returned</option>
          </select>
        </div>
      </div>

      {/* Assignments Table */}
      {isLoading ? (
        <LoadingState message="Loading asset custody records..." />
      ) : filteredAssignments.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="No asset assignments"
          description="Issue laptops, phones, or tools to active vendor employees."
          action={
            canManage ? (
              <Button onClick={() => setIsIssueOpen(true)} size="sm">
                Issue Asset
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Employee</TableHead>
                <TableHead className="font-semibold">Vendor</TableHead>
                <TableHead className="font-semibold">Issued Asset</TableHead>
                <TableHead className="font-semibold">Serial / Tag</TableHead>
                <TableHead className="font-semibold">Issue Date</TableHead>
                <TableHead className="font-semibold">Custody Status</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAssignments.map((assign: any) => (
                <TableRow key={assign.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-800">{assign.employees?.full_name}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {assign.employees?.employee_code}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-700">
                      {assign.employees?.vendors?.name || "Direct"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-xs text-slate-800">
                      {assign.inventory_items?.item_name}
                    </p>
                    <p className="text-[11px] text-slate-500">{assign.inventory_items?.category}</p>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-600">
                      {assign.inventory_items?.serial_number || "N/A"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">{assign.issue_date}</span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={assign.status} />
                    {assign.returned_date && (
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Ret: {assign.returned_date} ({assign.return_condition || "good"})
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {canManage && assign.status === "issued" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs border-slate-300 hover:bg-slate-100"
                        onClick={() => setReturnDialog(assign)}
                      >
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-slate-600" /> Record Return
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Issue Asset Dialog */}
      <Dialog open={isIssueOpen} onOpenChange={setIsIssueOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Asset to Employee</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Vendor *</Label>
              <select
                value={issueForm.vendor_id}
                onChange={(e) =>
                  setIssueForm({ ...issueForm, vendor_id: e.target.value, employee_id: "" })
                }
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="">Select Vendor...</option>
                {vendors.map((v: any) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Employee *</Label>
              <select
                value={issueForm.employee_id}
                onChange={(e) => setIssueForm({ ...issueForm, employee_id: e.target.value })}
                disabled={!issueForm.vendor_id}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none disabled:bg-slate-100"
              >
                <option value="">Choose Employee...</option>
                {vendorEmployees.map((emp: any) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.employee_code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Available Asset *</Label>
              <select
                value={issueForm.item_id}
                onChange={(e) => setIssueForm({ ...issueForm, item_id: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="">Select In-Stock Item...</option>
                {availableItems.map((item: any) => (
                  <option key={item.id} value={item.id}>
                    {item.item_name} ({item.item_code}) — {item.available_quantity} available
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Quantity</Label>
                <Input
                  type="number"
                  min="1"
                  max="1"
                  value={issueForm.quantity}
                  onChange={(e) => setIssueForm({ ...issueForm, quantity: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Issue Date</Label>
                <Input
                  type="date"
                  value={issueForm.issue_date}
                  onChange={(e) => setIssueForm({ ...issueForm, issue_date: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Custody Acknowledgement</Label>
              <Input
                value={issueForm.acknowledgement}
                onChange={(e) => setIssueForm({ ...issueForm, acknowledgement: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsIssueOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => issueMutation.mutate()}
              disabled={issueMutation.isPending || !issueForm.employee_id || !issueForm.item_id}
            >
              {issueMutation.isPending ? "Assigning..." : "Confirm Handover"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Return Dialog */}
      <Dialog open={!!returnDialog} onOpenChange={() => setReturnDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Asset Return</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            <p className="text-slate-600">
              Returning <strong>{returnDialog?.inventory_items?.item_name}</strong> from{" "}
              <strong>{returnDialog?.employees?.full_name}</strong>. Stock will be restored to inventory.
            </p>

            <div className="space-y-1">
              <Label className="text-xs">Return Condition</Label>
              <select
                value={returnCondition}
                onChange={(e) => setReturnCondition(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="good">Good / Functional (Return to Available Stock)</option>
                <option value="needs_repair">Needs Repair (Mark Under Repair)</option>
                <option value="damaged">Damaged (Mark for Scrapping)</option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnDialog(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                returnMutation.mutate({
                  id: returnDialog.id,
                  condition: returnCondition,
                })
              }
              disabled={returnMutation.isPending}
            >
              {returnMutation.isPending ? "Processing..." : "Confirm Return"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
