import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { SuperadminDashboard } from "@/components/dashboard/SuperadminDashboard";
import { HRDashboard } from "@/components/dashboard/HRDashboard";
import { AccountantDashboard } from "@/components/dashboard/AccountantDashboard";
import { OperatorDashboard } from "@/components/dashboard/OperatorDashboard";
import { EmployeeDashboard } from "@/components/dashboard/EmployeeDashboard";
import { LoadingState } from "@/components/shared/LoadingState";

export const Route = createFileRoute("/_app/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  const { user, loading } = useAuth();

  if (loading || !user) {
    return <LoadingState message="Loading your dashboard..." />;
  }

  switch (user.role) {
    case "superadmin":
      return <SuperadminDashboard />;
    case "hr":
      return <HRDashboard />;
    case "accountant":
      return <AccountantDashboard />;
    case "operator":
      return <OperatorDashboard />;
    case "employee":
      return <EmployeeDashboard />;
    default:
      return <div className="p-8 text-center text-muted-foreground">Unknown user role: {user.role}</div>;
  }
}
