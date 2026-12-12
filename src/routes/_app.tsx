import { useEffect, useState } from "react";
import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { TopNav } from "@/components/layout/TopNav";
import { NotificationPopupMonitor } from "@/components/layout/NotificationPopupMonitor";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { notificationsApi } from "@/lib/api-client";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const routerState = useRouterState();
  const pathname = routerState.location.pathname;
  const [liveUnreadCount, setLiveUnreadCount] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/login" });
    }
  }, [user, loading, navigate]);

  // Fetch unread notifications count for the authenticated user
  const { data: unreadNotifications = 0 } = useQuery({
    queryKey: ["unread-notifications-count", user?.id],
    queryFn: async () => {
      if (!user) return 0;
      try {
        const res = await notificationsApi.getUnreadCount();
        return res?.count ?? 0;
      } catch {
        return 0;
      }
    },
    enabled: !!user,
    refetchInterval: 10000,
  });

  const badgeCount = liveUnreadCount !== null ? liveUnreadCount : unreadNotifications;

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center login-mesh-bg text-white">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col items-center gap-4 p-8 rounded-2xl glass-card text-center"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-slate-200 p-2 shadow-xl shadow-slate-950/10">
            <img src="/logo-icon.png" alt="Tech Refresh Solution HRMS" className="h-full w-full object-contain" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900">Tech Refresh Solution HRMS</h3>
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>Verifying secure enterprise session...</span>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full mesh-gradient-bg">
        <AppSidebar role={user.role} user={user} onLogout={logout} />
        <SidebarInset className="flex flex-1 flex-col overflow-hidden bg-transparent">
          <TopNav
            user={user}
            onLogout={logout}
            unreadNotifications={badgeCount}
          />
          <NotificationPopupMonitor user={user} onUnreadCountChange={setLiveUnreadCount} />
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 scrollbar-thin">
            <div className="mx-auto max-w-7xl">
              <motion.div
                key={pathname}
                initial={{ opacity: 0.96 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.1, ease: "easeOut" }}
              >
                <Outlet />
              </motion.div>
            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
