import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/")({
  component: IndexPage,
});

function IndexPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading) {
      if (user) {
        navigate({ to: "/dashboard" });
      } else {
        navigate({ to: "/login" });
      }
    }
  }, [user, loading, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-slate-200 p-2 shadow-xl shadow-slate-950/5">
          <img src="/logo-icon.png" alt="Tech Refresh Solution HRMS" className="h-full w-full object-contain" />
        </div>
        <div className="text-center space-y-1">
          <h1 className="font-serif text-xl font-bold tracking-wider text-slate-900">
            TECH REFRESH
          </h1>
          <p className="text-[10px] font-semibold tracking-widest text-amber-700 uppercase">
            Solution
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          <span>Loading HRMS Console...</span>
        </div>
      </div>
    </div>
  );
}
