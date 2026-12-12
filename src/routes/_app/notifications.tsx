import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Inbox,
  CheckCheck,
  ExternalLink,
} from "lucide-react";
import { notificationsApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { canAccess, routeToModule } from "@/lib/permissions";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { format } from "date-fns";

const formatSafeDate = (d: any, fmt = "PP p"): string => {
  if (!d) return "—";
  try {
    const parsed = new Date(d);
    if (isNaN(parsed.getTime())) return "—";
    return format(parsed, fmt);
  } catch {
    return "—";
  }
};

export const Route = createFileRoute("/_app/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  // Query notifications
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications-list", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const res = await notificationsApi.getAll();
      return res?.data || [];
    },
    enabled: !!user,
  });

  // Mark single as read
  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await notificationsApi.markAsRead(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
    },
  });

  // Mark all as read
  const markAllMutation = useMutation({
    mutationFn: async () => {
      if (!user) return;
      await notificationsApi.markAllAsRead();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
      toast.success("All notifications marked as read");
    },
  });

  const filteredNotifications = notifications.filter((n: any) =>
    filter === "all" ? true : !n.is_read
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        description="System notifications, document verification alerts, leave status updates, and payroll approvals."
        actions={
          notifications.some((n: any) => !n.is_read) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
            >
              <CheckCheck className="mr-1.5 h-3.5 w-3.5" /> Mark All as Read
            </Button>
          )
        }
      />

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <Button
          size="sm"
          variant={filter === "all" ? "default" : "ghost"}
          onClick={() => setFilter("all")}
          className="text-xs h-8"
        >
          All ({notifications.length})
        </Button>
        <Button
          size="sm"
          variant={filter === "unread" ? "default" : "ghost"}
          onClick={() => setFilter("unread")}
          className="text-xs h-8"
        >
          Unread ({notifications.filter((n: any) => !n.is_read).length})
        </Button>
      </div>

      {isLoading ? (
        <LoadingState message="Loading notifications..." />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No notifications"
          description={
            filter === "unread"
              ? "You have caught up with all your updates!"
              : "No activity alerts recorded for your account."
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredNotifications.map((notif: any) => (
            <div
              key={notif.id}
              className={`flex items-start justify-between rounded-xl border p-4 transition-all ${
                notif.is_read
                  ? "border-slate-200 bg-white"
                  : "border-primary/30 bg-primary/5 shadow-xs"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg ${
                    notif.type === "success"
                      ? "bg-emerald-100 text-emerald-700"
                      : notif.type === "warning"
                      ? "bg-amber-100 text-amber-700"
                      : notif.type === "error"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800">{notif.title}</p>
                    {!notif.is_read && (
                      <span className="h-2 w-2 rounded-full bg-primary" />
                    )}
                  </div>
                  {notif.message && (
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-2xl">
                      {notif.message}
                    </p>
                  )}
                  <p className="mt-2 text-[10px] text-slate-400">
                    {formatSafeDate(notif.created_at || notif.createdAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {notif.link && (() => {
                  const mod = routeToModule(notif.link);
                  const allowed = !mod || (user && canAccess(user.role, mod));
                  if (!allowed) return null;
                  return (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs"
                      onClick={() => {
                        if (!notif.is_read) {
                          markReadMutation.mutate(notif.id);
                        }
                        navigate({ to: notif.link as any });
                      }}
                    >
                      <ExternalLink className="mr-1 h-3.5 w-3.5" />
                      Check
                    </Button>
                  );
                })()}
                {!notif.is_read && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-xs text-slate-500 hover:text-slate-800"
                    onClick={() => markReadMutation.mutate(notif.id)}
                  >
                    Mark as Read
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
