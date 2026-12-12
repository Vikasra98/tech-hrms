import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { notificationsApi } from "@/lib/api-client";
import type { AuthUser } from "@/lib/auth";
import { canAccess, routeToModule } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface NotificationItem {
  id: string;
  user_id?: string | null;
  title: string;
  message?: string;
  type?: "info" | "success" | "warning" | "alert" | "error" | string;
  is_read: boolean;
  link?: string | null;
  created_at?: string;
  createdAt?: string;
}

interface NotificationPopupMonitorProps {
  user: AuthUser;
  onUnreadCountChange?: (count: number) => void;
}

const getDismissedStorageKey = (userId: string) => `trs_popup_dismissed_${userId}`;

function readDismissedIds(userId: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(getDismissedStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeDismissedIds(userId: string, ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(getDismissedStorageKey(userId), JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage quota issues
  }
}

export function clearDismissedNotificationPopups() {
  if (typeof window === "undefined") return;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith("trs_popup_dismissed_")) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}

function formatSafeTimestamp(value?: string): string {
  if (!value) return "Just now";
  try {
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) return "Just now";
    return format(parsed, "PP p");
  } catch {
    return "Just now";
  }
}

function getSafeTargetLink(user: AuthUser, rawLink?: string | null): string {
  if (!rawLink || typeof rawLink !== "string") return "/notifications";
  const mod = routeToModule(rawLink);
  if (!mod || canAccess(user.role, mod)) {
    return rawLink;
  }
  return "/notifications";
}

function getTypeStyle(type?: string) {
  switch (type) {
    case "warning":
      return {
        badge: "Action / Approval Required",
        badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
        iconBg: "bg-amber-100 text-amber-700",
        Icon: AlertTriangle,
      };
    case "alert":
    case "error":
      return {
        badge: "Attention Required",
        badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
        iconBg: "bg-rose-100 text-rose-700",
        Icon: AlertCircle,
      };
    case "success":
      return {
        badge: "Approved / Completed",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
        iconBg: "bg-emerald-100 text-emerald-700",
        Icon: CheckCircle2,
      };
    default:
      return {
        badge: "Notification Update",
        badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
        iconBg: "bg-blue-100 text-blue-700",
        Icon: Info,
      };
  }
}

/**
 * Polls notifications for the active user and displays a popup dialog whenever
 * unread notifications or role-dependent approval/update alerts arrive.
 */
export function NotificationPopupMonitor({
  user,
  onUnreadCountChange,
}: NotificationPopupMonitorProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => readDismissedIds(user.id));
  const [activeIndex, setActiveIndex] = useState(0);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  // Reload dismissed IDs if user changes
  useEffect(() => {
    setDismissedIds(readDismissedIds(user.id));
    seenIdsRef.current = new Set();
    initializedRef.current = false;
    setActiveIndex(0);
  }, [user.id]);

  const { data: notifications = [] } = useQuery<NotificationItem[]>({
    queryKey: ["notifications-list", user.id],
    queryFn: async () => {
      try {
        const res = await notificationsApi.getAll();
        return Array.isArray(res?.data) ? res.data : [];
      } catch {
        return [];
      }
    },
    enabled: !!user?.id,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.is_read),
    [notifications]
  );

  // Keep parent unread badge count synced immediately
  useEffect(() => {
    onUnreadCountChange?.(unreadNotifications.length);
  }, [unreadNotifications.length, onUnreadCountChange]);

  const popupQueue = useMemo(
    () => unreadNotifications.filter((n) => !dismissedIds.has(String(n.id))),
    [unreadNotifications, dismissedIds]
  );

  // Toast subtle cue if a brand new notification arrives while another popup is already open
  useEffect(() => {
    if (!initializedRef.current) {
      notifications.forEach((n) => seenIdsRef.current.add(String(n.id)));
      initializedRef.current = true;
      return;
    }

    const newlyArrived = unreadNotifications.filter((n) => !seenIdsRef.current.has(String(n.id)));
    if (newlyArrived.length > 0) {
      newlyArrived.forEach((n) => seenIdsRef.current.add(String(n.id)));
      if (popupQueue.length > 1) {
        toast.info(`New notification: ${newlyArrived[0]!.title}`);
      }
    }
  }, [notifications, unreadNotifications, popupQueue.length]);

  // Clamp activeIndex if queue shrinks
  useEffect(() => {
    if (popupQueue.length === 0) {
      setActiveIndex(0);
    } else if (activeIndex >= popupQueue.length) {
      setActiveIndex(popupQueue.length - 1);
    }
  }, [popupQueue.length, activeIndex]);

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await notificationsApi.markAsRead(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await notificationsApi.markAllAsRead();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications-list"] });
      queryClient.invalidateQueries({ queryKey: ["unread-notifications-count"] });
      toast.success("All notifications marked as read");
    },
  });

  const acknowledgeIds = (ids: string[]) => {
    setDismissedIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(String(id)));
      writeDismissedIds(user.id, next);
      return next;
    });
  };

  const isOpen = popupQueue.length > 0;
  const current = popupQueue[activeIndex] || popupQueue[0];

  if (!isOpen || !current) {
    return null;
  }

  const style = getTypeStyle(current.type);
  const TypeIcon = style.Icon;
  const targetLink = getSafeTargetLink(user, current.link);

  const handleDismissCurrentAndQueue = () => {
    acknowledgeIds(popupQueue.map((n) => String(n.id)));
  };

  const handleMarkCurrentRead = () => {
    acknowledgeIds([String(current.id)]);
    markReadMutation.mutate(current.id);
  };

  const handleOpenAndCheck = () => {
    acknowledgeIds([String(current.id)]);
    markReadMutation.mutate(current.id);
    navigate({ to: targetLink as any });
  };

  const handleMarkAllRead = () => {
    acknowledgeIds(popupQueue.map((n) => String(n.id)));
    markAllMutation.mutate();
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          handleDismissCurrentAndQueue();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg rounded-2xl border border-slate-200 bg-white p-0 overflow-hidden shadow-2xl">
        <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-3.5 flex items-center justify-between pr-12">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <BellRing className="h-3.5 w-3.5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Live Notification Alert
            </span>
          </div>
          {popupQueue.length > 1 && (
            <div className="flex items-center gap-1 text-xs font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                disabled={activeIndex === 0}
                className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-40 cursor-pointer"
                aria-label="Previous notification"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="tabular-nums px-1">
                {activeIndex + 1} / {popupQueue.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((i) => Math.min(popupQueue.length - 1, i + 1))}
                disabled={activeIndex >= popupQueue.length - 1}
                className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-40 cursor-pointer"
                aria-label="Next notification"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="p-5 space-y-4">
          <DialogHeader className="space-y-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badgeClass}`}
              >
                <TypeIcon className="h-3 w-3" />
                {style.badge}
              </span>
              <span className="text-[11px] text-slate-400">
                {formatSafeTimestamp(current.created_at || current.createdAt)}
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}
              >
                <TypeIcon className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <DialogTitle className="text-base font-bold text-slate-900 leading-snug">
                  {current.title}
                </DialogTitle>
                <DialogDescription className="text-sm text-slate-600 leading-relaxed">
                  {current.message || "You have a new update requiring your attention."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <DialogFooter className="flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDismissCurrentAndQueue}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Later
              </Button>
              {popupQueue.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleMarkAllRead}
                  disabled={markAllMutation.isPending}
                  className="text-xs text-slate-600 hover:text-slate-900"
                >
                  <CheckCheck className="mr-1 h-3.5 w-3.5" />
                  Mark All Read
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleMarkCurrentRead}
                disabled={markReadMutation.isPending}
                className="text-xs"
              >
                <Check className="mr-1 h-3.5 w-3.5" />
                Mark as Read
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenAndCheck}
                className="text-xs bg-blue-600 hover:bg-blue-700 text-white"
              >
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Check &amp; Open
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
