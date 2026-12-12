import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DollarSign,
  Plus,
  Search,
  Filter,
  Calculator,
  Building2,
  Calendar,
  Eye,
  Edit,
  TrendingUp,
} from "lucide-react";
import { salaryApi, clientsApi, employeesApi, vendorsApi } from "@/lib/api-client";
import { getClients } from "@/lib/client-project-pnl-store";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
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
} from "@/components/ui/dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/salary")({
  component: SalaryStructuresPage,
});

function SalaryStructuresPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = user?.role === "accountant" || user?.role === "superadmin";

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedVendor, setSelectedVendor] = useState<string>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedStructure, setSelectedStructure] = useState<any>(null);

  // Form State
  const initialForm = {
    employee_id: "",
    vendor_id: "",
    effective_from: new Date().toISOString().split("T")[0],
    basic: 25000,
    hra: 10000,
    other_allowances: 5000,
    pf_deduction: 1800,
    esic_deduction: 750,
    tds: 500,
    advance_recovery: 0,
    other_deductions: 0,
  };

  const [form, setForm] = useState(initialForm);

  // Computed totals for preview
  const gross = Number(form.basic || 0) + Number(form.hra || 0) + Number(form.other_allowances || 0);
  const totalDeductions =
    Number(form.pf_deduction || 0) +
    Number(form.esic_deduction || 0) +
    Number(form.tds || 0) +
    Number(form.advance_recovery || 0) +
    Number(form.other_deductions || 0);
  const net = gross - totalDeductions;

  // Query salary structures
  const { data: structures = [], isLoading } = useQuery({
    queryKey: ["salary-structures-list"],
    queryFn: async () => {
      try {
        const res = await salaryApi.getAll();
        return res?.data || [];
      } catch (err) {
        console.error("Failed to load salary structures:", err);
        return [];
      }
    },
  });

  // Query vendors
  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-list-salary"],
    queryFn: async () => {
      try {
        const res = await (vendorsApi || clientsApi).getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data;
        }
      } catch (err) {
        console.error("Failed to load vendors:", err);
      }
      return getClients();
    },
  });

  // Query employees for selected vendor
  const { data: vendorEmployees = [] } = useQuery({
    queryKey: ["employees-for-salary", form.vendor_id],
    queryFn: async () => {
      if (!form.vendor_id) return [];
      try {
        const res = await employeesApi.getAll({ vendor_id: form.vendor_id, client_id: form.vendor_id });
        if (res?.data && Array.isArray(res.data) && res.data.length > 0) {
          return res.data.map((e: any) => ({
            id: e.id,
            employee_code: e.employee_code,
            full_name: `${e.first_name || ""} ${e.last_name || ""}`.trim() || e.first_name || e.full_name,
            fixed_wages: Number(e.fixed_wages) || 0,
            take_home_salary: Number(e.take_home_salary) || 0,
            date_of_joining: e.date_of_joining || "",
            client_id: e.client_id,
          }));
        }
      } catch (err) {
        console.error("Failed to load employees for vendor:", err);
      }
      return [];
    },
    enabled: !!form.vendor_id,
  });

  // Handler for selecting an employee:
  // Requirement 4: If previous structure exists, auto-fetch previous data to update when salary increases
  // Requirement 3: If fresh, auto-fetch from employee details (DOJ, Fixed Wages, Net in Hand, % distribution)
  const handleEmployeeChange = (empId: string) => {
    if (!empId) {
      setForm((prev) => ({ ...prev, employee_id: "" }));
      return;
    }

    const selectedEmp = vendorEmployees.find((e: any) => e.id === empId);

    // Check if salary structure already defined for this employee (Requirement 4)
    const existing = structures.find(
      (st: any) =>
        st.employee_id === empId ||
        st.employee?.id === empId ||
        st.employees?.id === empId ||
        (selectedEmp &&
          (st.employee?.employee_code === selectedEmp.employee_code ||
            st.employees?.employee_code === selectedEmp.employee_code))
    );

    if (existing) {
      setForm((prev) => ({
        ...prev,
        employee_id: empId,
        effective_from: existing.effective_from || new Date().toISOString().split("T")[0],
        basic: Number(existing.basic) || 0,
        hra: Number(existing.hra) || 0,
        other_allowances: Number(existing.other_allowances) || 0,
        pf_deduction: Number(existing.pf_deduction) || 0,
        esic_deduction: Number(existing.esic_deduction) || 0,
        tds: Number(existing.tds) || 0,
        advance_recovery: Number(existing.advance_recovery) || 0,
        other_deductions: Number(existing.other_deductions) || 0,
      }));
      toast.info(`Loaded existing salary structure for ${selectedEmp?.full_name || "employee"}. You can update it.`);
    } else if (selectedEmp) {
      // Requirement 3: Auto-calculate from Employee Details:
      // Effective From = DOJ
      // Gross Salary = Fixed Wages
      // Take Home Salary = Net in Hand
      // Basic (50%), HRA (30%), other Allowance (remainder to sum to Fixed Wages)
      // Other Deduction = Fixed Wages - Net in Hand
      // Other fields mentioned zero
      const grossWages = Number(selectedEmp.fixed_wages) || 0;
      const netWages = Number(selectedEmp.take_home_salary) || 0;
      const doj = selectedEmp.date_of_joining || new Date().toISOString().split("T")[0];

      const basic = Math.round(grossWages * 0.5);
      const hra = Math.round(grossWages * 0.3);
      const otherAllowances = Math.max(0, grossWages - basic - hra);
      const otherDeductions = Math.max(0, grossWages - netWages);

      setForm((prev) => ({
        ...prev,
        employee_id: empId,
        effective_from: doj,
        basic,
        hra,
        other_allowances: otherAllowances,
        pf_deduction: 0,
        esic_deduction: 0,
        tds: 0,
        advance_recovery: 0,
        other_deductions: otherDeductions,
      }));
      toast.success(
        `Auto-fetched from employee details: Gross ₹${grossWages.toLocaleString("en-IN")}, Net ₹${netWages.toLocaleString("en-IN")}`
      );
    } else {
      setForm((prev) => ({ ...prev, employee_id: empId }));
    }
  };

  // Helper when Gross Salary is increased: auto-distribute components by %
  const handleUpdateGrossByPercent = (newGross: number) => {
    const val = Number(newGross) || 0;
    const basic = Math.round(val * 0.5);
    const hra = Math.round(val * 0.3);
    const otherAllowances = Math.max(0, val - basic - hra);
    setForm((prev) => ({
      ...prev,
      basic,
      hra,
      other_allowances: otherAllowances,
    }));
    toast.success(`Recalculated with % (Basic: 50%, HRA: 30%, Other Allowances: 20%)`);
  };

  // Open Edit Modal for existing salary structure
  const handleOpenEdit = (st: any) => {
    const empId = st.employee_id || st.employee?.id || st.employees?.id || "";
    const vendorId = st.client_id || st.vendor_id || st.client?.id || st.vendors?.id || "";

    setForm({
      employee_id: empId,
      vendor_id: vendorId,
      effective_from: st.effective_from || new Date().toISOString().split("T")[0],
      basic: Number(st.basic) || 0,
      hra: Number(st.hra) || 0,
      other_allowances: Number(st.other_allowances) || 0,
      pf_deduction: Number(st.pf_deduction) || 0,
      esic_deduction: Number(st.esic_deduction) || 0,
      tds: Number(st.tds) || 0,
      advance_recovery: Number(st.advance_recovery) || 0,
      other_deductions: Number(st.other_deductions) || 0,
    });
    setIsModalOpen(true);
  };

  // Save Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form.employee_id || !form.vendor_id || !form.effective_from) {
        throw new Error("Employee, vendor and effective date are required");
      }
      if (net < 0) {
        throw new Error("Net salary cannot be negative");
      }

      await salaryApi.upsert({
        employee_id: form.employee_id,
        vendor_id: form.vendor_id,
        effective_from: form.effective_from,
        basic: form.basic,
        hra: form.hra,
        other_allowances: form.other_allowances,
        pf_deduction: form.pf_deduction,
        esic_deduction: form.esic_deduction,
        tds: form.tds,
        advance_recovery: form.advance_recovery,
        other_deductions: form.other_deductions,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["salary-structures-list"] });
      setIsModalOpen(false);
      setForm(initialForm);
      toast.success("Salary structure successfully defined");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to save salary structure");
    },
  });

  const openNew = () => {
    setForm({
      ...initialForm,
      vendor_id: vendors[0]?.id || "",
    });
    setIsModalOpen(true);
  };

  const filteredStructures = structures.filter((st: any) => {
    const name = st.employees?.full_name || st.employee?.full_name || "";
    const code = st.employees?.employee_code || st.employee?.employee_code || "";
    const vendorName = st.vendors?.name || st.client?.name || "";

    const matchesSearch =
      name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vendorName.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesVendor =
      selectedVendor === "all" ||
      st.vendor_id === selectedVendor ||
      st.client_id === selectedVendor ||
      st.client?.id === selectedVendor;

    return matchesSearch && matchesVendor;
  });

  const handleExportSalaryExcel = () => {
    exportToExcel(
      "Salary_Structures",
      filteredStructures.map((st: any, idx: number) => ({
        "S No.": idx + 1,
        Employee: st.employees?.full_name || st.employee?.full_name || "",
        "Emp Code": st.employees?.employee_code || st.employee?.employee_code || "",
        Designation: st.employees?.designation || st.employee?.designation || "",
        Vendor: st.vendors?.name || st.client?.name || "Direct",
        "Effective From": st.effective_from || "",
        Basic: Number(st.basic) || 0,
        "HRA & Allowances": (Number(st.hra) || 0) + (Number(st.other_allowances) || 0),
        "Gross Salary": Number(st.gross) || 0,
        "Total Deductions": Number(st.total_deductions) || 0,
        "Net Payable": Number(st.net) || 0,
      })),
      "Salary Structures"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Salary Structures & Compensation"
        description="Configure CTC components, statutory PF/ESIC deductions, and effective salary schedules."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportSalaryExcel} />
            {canEdit && (
              <Button onClick={openNew} size="sm">
                <Plus className="mr-1.5 h-4 w-4" /> Define Salary Structure
              </Button>
            )}
          </div>
        }
      />

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search employee, designation, vendor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium">Vendor:</span>
          <select
            value={selectedVendor}
            onChange={(e) => setSelectedVendor(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
          >
            <option value="all">All Vendors</option>
            {vendors.map((v: any) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Salary Structures Table */}
      {isLoading ? (
        <LoadingState message="Loading compensation structures..." />
      ) : filteredStructures.length === 0 ? (
        <EmptyState
          icon={Calculator}
          title="No salary structures found"
          description="Create salary structures for vendor employees to enable payroll processing."
          action={
            canEdit ? (
              <Button onClick={openNew} size="sm">
                Define Structure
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
                <TableHead className="font-semibold">Effective From</TableHead>
                <TableHead className="font-semibold text-right">Basic</TableHead>
                <TableHead className="font-semibold text-right">HRA / Allowances</TableHead>
                <TableHead className="font-semibold text-right">Gross Salary</TableHead>
                <TableHead className="font-semibold text-right">Deductions</TableHead>
                <TableHead className="font-semibold text-right">Net Payable</TableHead>
                <TableHead className="text-right font-semibold">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStructures.map((st: any) => (
                <TableRow key={st.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div>
                      <p className="font-semibold text-slate-800">{st.employees?.full_name || st.employee?.full_name}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {st.employees?.employee_code || st.employee?.employee_code} • {st.employees?.designation || st.employee?.designation}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">{st.vendors?.name || st.client?.name || "Direct"}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-700">{st.effective_from}</span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">
                    {INR.format(st.basic)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-slate-600">
                    {INR.format(Number(st.hra) + Number(st.other_allowances))}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-slate-800">
                    {INR.format(st.gross)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-rose-600">
                    - {INR.format(st.total_deductions)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-bold text-emerald-700 bg-emerald-50/40">
                    {INR.format(st.net)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        title="Edit / Update Salary"
                        onClick={() => handleOpenEdit(st)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-500 hover:text-slate-700 hover:bg-slate-100"
                        title="View Breakdown"
                        onClick={() => setSelectedStructure(st)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Define Salary Structure Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Define Salary Structure</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Vendor *</Label>
                <select
                  value={form.vendor_id}
                  onChange={(e) => setForm({ ...form, vendor_id: e.target.value, employee_id: "" })}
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
                  value={form.employee_id}
                  onChange={(e) => handleEmployeeChange(e.target.value)}
                  disabled={!form.vendor_id}
                  className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none disabled:bg-slate-100"
                >
                  <option value="">Select Employee...</option>
                  {vendorEmployees.map((emp: any) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.employee_code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Effective From *</Label>
                <Input
                  type="date"
                  value={form.effective_from}
                  onChange={(e) => setForm({ ...form, effective_from: e.target.value })}
                  className="h-10 text-xs"
                />
              </div>
            </div>

            {/* Quick Gross Salary & Salary Increase Helper */}
            <div className="rounded-lg bg-blue-50/70 border border-blue-200/80 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-semibold text-blue-900 block">Gross Salary (Fixed Wages)</span>
                <span className="text-[11px] text-blue-700">
                  Current Gross: {INR.format(gross)} â€¢ Auto-calculate defined % (Basic 50%, HRA 30%, Other Allowances 20%)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  placeholder="New Gross â‚¹"
                  defaultValue={gross || ""}
                  key={gross}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleUpdateGrossByPercent(Number((e.target as HTMLInputElement).value));
                    }
                  }}
                  id="quickGrossInput"
                  className="h-8 w-32 bg-white text-xs font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs bg-white text-blue-700 border-blue-300 hover:bg-blue-100 font-semibold"
                  onClick={() => {
                    const input = document.getElementById("quickGrossInput") as HTMLInputElement;
                    if (input && input.value) {
                      handleUpdateGrossByPercent(Number(input.value));
                    } else {
                      handleUpdateGrossByPercent(gross);
                    }
                  }}
                >
                  <Calculator className="mr-1 h-3.5 w-3.5" /> Apply %
                </Button>
              </div>
            </div>

            {/* Earnings Breakdown */}
            <div className="rounded-lg border border-slate-200 p-3.5 space-y-3">
              <p className="text-xs font-semibold uppercase text-slate-800">Monthly Earnings (INR)</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Basic Salary *</Label>
                  <Input
                    type="number"
                    value={form.basic}
                    onChange={(e) => setForm({ ...form, basic: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">HRA</Label>
                  <Input
                    type="number"
                    value={form.hra}
                    onChange={(e) => setForm({ ...form, hra: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Other Allowances</Label>
                  <Input
                    type="number"
                    value={form.other_allowances}
                    onChange={(e) => setForm({ ...form, other_allowances: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            {/* Deductions Breakdown */}
            <div className="rounded-lg border border-slate-200 p-3.5 space-y-3">
              <p className="text-xs font-semibold uppercase text-slate-800">Statutory & Other Deductions (INR)</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">PF Employee Share</Label>
                  <Input
                    type="number"
                    value={form.pf_deduction}
                    onChange={(e) => setForm({ ...form, pf_deduction: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">ESIC Employee Share</Label>
                  <Input
                    type="number"
                    value={form.esic_deduction}
                    onChange={(e) => setForm({ ...form, esic_deduction: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">TDS / Income Tax</Label>
                  <Input
                    type="number"
                    value={form.tds}
                    onChange={(e) => setForm({ ...form, tds: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Advance Recovery</Label>
                  <Input
                    type="number"
                    value={form.advance_recovery}
                    onChange={(e) => setForm({ ...form, advance_recovery: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Other Deductions</Label>
                  <Input
                    type="number"
                    value={form.other_deductions}
                    onChange={(e) => setForm({ ...form, other_deductions: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            {/* Live Calculation Summary */}
            <div className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-4 border border-slate-200">
              <div>
                <p className="text-xs text-muted-foreground">Gross Salary</p>
                <p className="text-base font-bold text-slate-800">{INR.format(gross)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Deductions</p>
                <p className="text-base font-bold text-rose-600">- {INR.format(totalDeductions)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Net In-Hand</p>
                <p className="text-base font-bold text-emerald-700">{INR.format(net)}</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !form.employee_id || net < 0}
            >
              {saveMutation.isPending ? "Saving..." : "Save Structure"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Salary Breakdown Drawer */}
      <Dialog open={!!selectedStructure} onOpenChange={() => setSelectedStructure(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Compensation Breakdown</DialogTitle>
          </DialogHeader>
          {selectedStructure && (
            <div className="space-y-3 py-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="font-semibold text-slate-800 text-sm">
                  {selectedStructure.employees?.full_name || selectedStructure.employee?.full_name}
                </p>
                <p className="text-muted-foreground">
                  {selectedStructure.employees?.employee_code || selectedStructure.employee?.employee_code} • {selectedStructure.vendors?.name || selectedStructure.client?.name}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Effective from: {selectedStructure.effective_from}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <p className="font-semibold text-slate-800 uppercase tracking-wide">Earnings</p>
                <div className="flex justify-between">
                  <span>Basic Salary</span>
                  <span className="font-mono">{INR.format(selectedStructure.basic)}</span>
                </div>
                <div className="flex justify-between">
                  <span>HRA</span>
                  <span className="font-mono">{INR.format(selectedStructure.hra)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Other Allowances</span>
                  <span className="font-mono">{INR.format(selectedStructure.other_allowances)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-800 border-t pt-1">
                  <span>Gross Salary</span>
                  <span className="font-mono">{INR.format(selectedStructure.gross)}</span>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <p className="font-semibold text-slate-800 uppercase tracking-wide">Deductions</p>
                <div className="flex justify-between">
                  <span>Provident Fund (PF)</span>
                  <span className="font-mono">{INR.format(selectedStructure.pf_deduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span>ESIC</span>
                  <span className="font-mono">{INR.format(selectedStructure.esic_deduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span>TDS</span>
                  <span className="font-mono">{INR.format(selectedStructure.tds)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Advance Recovery</span>
                  <span className="font-mono">{INR.format(selectedStructure.advance_recovery)}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-600 border-t pt-1">
                  <span>Total Deductions</span>
                  <span className="font-mono">- {INR.format(selectedStructure.total_deductions)}</span>
                </div>
              </div>

              <div className="flex justify-between font-bold text-sm text-emerald-700 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                <span>Net Salary</span>
                <span className="font-mono">{INR.format(selectedStructure.net)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
