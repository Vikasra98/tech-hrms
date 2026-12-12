import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "success" | "warning" | "error" | "info" | "outline";

interface StatusBadgeProps {
  status: string;
  variant?: BadgeVariant;
  className?: string;
  showDot?: boolean;
}

export function StatusBadge({ status, variant, className, showDot = true }: StatusBadgeProps) {
  const normalized = (status || "").toLowerCase().trim();

  let resolvedVariant = variant;

  if (!resolvedVariant) {
    if (
      ["active", "approved", "verified", "paid", "present", "joined", "pass", "good", "completed"].includes(
        normalized
      )
    ) {
      resolvedVariant = "success";
    } else if (
      [
        "pending",
        "draft",
        "submitted",
        "on_hold",
        "on hold",
        "half_day",
        "half day",
        "shortlisted",
        "interview_scheduled",
        "under_repair",
        "needs_repair",
      ].includes(normalized)
    ) {
      resolvedVariant = "warning";
    } else if (
      [
        "rejected",
        "terminated",
        "inactive",
        "resigned",
        "absent",
        "lost",
        "scrapped",
        "fail",
        "declined",
        "damaged",
      ].includes(normalized)
    ) {
      resolvedVariant = "error";
    } else if (
      ["leave", "weekly_off", "holiday", "selected", "offered", "open", "issued"].includes(
        normalized
      )
    ) {
      resolvedVariant = "info";
    } else {
      resolvedVariant = "default";
    }
  }

  const formatLabel = (txt: string) => {
    return txt.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const VARIANT_STYLES: Record<
    BadgeVariant,
    { badge: string; dot: string; ping: boolean }
  > = {
    success: {
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80 shadow-xs",
      dot: "bg-emerald-500",
      ping: true,
    },
    warning: {
      badge: "bg-amber-50 text-amber-700 border-amber-200/80 shadow-xs",
      dot: "bg-amber-500",
      ping: false,
    },
    error: {
      badge: "bg-rose-50 text-rose-700 border-rose-200/80 shadow-xs",
      dot: "bg-rose-500",
      ping: false,
    },
    info: {
      badge: "bg-sky-50 text-sky-700 border-sky-200/80 shadow-xs",
      dot: "bg-sky-500",
      ping: false,
    },
    default: {
      badge: "bg-slate-100 text-slate-700 border-slate-200 shadow-xs",
      dot: "bg-slate-400",
      ping: false,
    },
    outline: {
      badge: "border-slate-300 text-slate-700 bg-transparent",
      dot: "bg-slate-400",
      ping: false,
    },
  };

  const current = VARIANT_STYLES[resolvedVariant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-all duration-200",
        current.badge,
        className
      )}
    >
      {showDot && (
        <span className="relative flex h-1.5 w-1.5">
          {current.ping && (
            <span
              className={cn(
                "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                current.dot
              )}
            />
          )}
          <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", current.dot)} />
        </span>
      )}
      <span>{formatLabel(status)}</span>
    </span>
  );
}
