import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  DollarSign,
  Building2,
  Calendar,
  Receipt,
  Calculator,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { INR } from "@/lib/constants";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export const Route = createFileRoute("/_app/my-salary")({
  component: MySalaryPage,
});

function MySalaryPage() {
  const { user } = useAuth();

  // Query own employee
  const { data: employee } = useQuery({
    queryKey: ["my-employee-profile-sal", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("employees")
        .select("id, full_name, employee_code, vendors(name)")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // Query latest salary structure
  const { data: structure, isLoading } = useQuery({
    queryKey: ["my-salary-structure", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return null;
      const { data, error } = await supabase
        .from("salary_structures")
        .select("*")
        .eq("employee_id", employee.id)
        .order("effective_from", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!employee?.id,
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="My Compensation & Salary Structure"
        description="Detailed breakdown of your CTC, monthly basic salary, statutory PF/ESIC deductions, and net in-hand."
      />

      {isLoading ? (
        <LoadingState message="Loading your compensation breakdown..." />
      ) : !structure ? (
        <EmptyState
          icon={Calculator}
          title="No salary structure configured"
          description="Your salary structure is currently being finalized by the finance department."
        />
      ) : (
        <div className="space-y-6">
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h3 className="text-lg font-bold text-primary">Monthly CTC Package</h3>
                  <p className="text-xs text-muted-foreground">
                    Vendor: {employee?.vendors?.name} • Effective from: {structure.effective_from}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground block">Net Monthly In-Hand</span>
                  <span className="text-2xl font-bold font-mono text-emerald-700">
                    {INR.format(structure.net)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Earnings */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-slate-800">
                  Monthly Gross Earnings
                </CardTitle>
                <CardDescription>Salary components before deductions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">Basic Pay</span>
                  <span className="font-mono font-medium">{INR.format(structure.basic)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">House Rent Allowance (HRA)</span>
                  <span className="font-mono font-medium">{INR.format(structure.hra)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">Other Allowances</span>
                  <span className="font-mono font-medium">{INR.format(structure.other_allowances)}</span>
                </div>
                <div className="flex justify-between pt-1 font-bold text-slate-800 text-sm">
                  <span>Gross Salary</span>
                  <span className="font-mono">{INR.format(structure.gross)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Deductions */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-slate-800">
                  Statutory Deductions
                </CardTitle>
                <CardDescription>PF, ESIC, Tax and Recoveries</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">Employee Provident Fund (PF)</span>
                  <span className="font-mono font-medium">{INR.format(structure.pf_deduction)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">Employee State Insurance (ESIC)</span>
                  <span className="font-mono font-medium">{INR.format(structure.esic_deduction)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">Income Tax (TDS)</span>
                  <span className="font-mono font-medium">{INR.format(structure.tds)}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-slate-600">Other Recoveries</span>
                  <span className="font-mono font-medium">{INR.format(structure.other_deductions)}</span>
                </div>
                <div className="flex justify-between pt-1 font-bold text-rose-600 text-sm">
                  <span>Total Deductions</span>
                  <span className="font-mono">- {INR.format(structure.total_deductions)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
