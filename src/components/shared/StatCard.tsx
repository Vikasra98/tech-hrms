import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useGsapCountUp } from "@/lib/animations";

export type StatCardVariant = "blue" | "emerald" | "amber" | "violet" | "rose" | "teal";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    label: string;
  };
  className?: string;
  badge?: string;
  variant?: StatCardVariant;
  onClick?: () => void;
}

const VARIANT_STYLES: Record<
  StatCardVariant,
  {
    iconBg: string;
    iconColor: string;
    glow: string;
    borderTop: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  blue: {
    iconBg: "bg-blue-500/10",
    iconColor: "text-blue-600",
    glow: "group-hover:shadow-blue-500/10",
    borderTop: "border-t-blue-500",
    badgeBg: "bg-blue-50 border border-blue-200/60",
    badgeText: "text-blue-700",
  },
  emerald: {
    iconBg: "bg-emerald-500/10",
    iconColor: "text-emerald-600",
    glow: "group-hover:shadow-emerald-500/10",
    borderTop: "border-t-emerald-500",
    badgeBg: "bg-emerald-50 border border-emerald-200/60",
    badgeText: "text-emerald-700",
  },
  amber: {
    iconBg: "bg-amber-500/10",
    iconColor: "text-amber-600",
    glow: "group-hover:shadow-amber-500/10",
    borderTop: "border-t-amber-500",
    badgeBg: "bg-amber-50 border border-amber-200/60",
    badgeText: "text-amber-700",
  },
  violet: {
    iconBg: "bg-indigo-500/10",
    iconColor: "text-indigo-600",
    glow: "group-hover:shadow-indigo-500/10",
    borderTop: "border-t-indigo-500",
    badgeBg: "bg-indigo-50 border border-indigo-200/60",
    badgeText: "text-indigo-700",
  },
  rose: {
    iconBg: "bg-rose-500/10",
    iconColor: "text-rose-600",
    glow: "group-hover:shadow-rose-500/10",
    borderTop: "border-t-rose-500",
    badgeBg: "bg-rose-50 border border-rose-200/60",
    badgeText: "text-rose-700",
  },
  teal: {
    iconBg: "bg-teal-500/10",
    iconColor: "text-teal-600",
    glow: "group-hover:shadow-teal-500/10",
    borderTop: "border-t-teal-500",
    badgeBg: "bg-teal-50 border border-teal-200/60",
    badgeText: "text-teal-700",
  },
};

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  className,
  badge,
  variant = "blue",
  onClick,
}: StatCardProps) {
  const styles = VARIANT_STYLES[variant];
  const valueRef = useGsapCountUp(value, 1.2);

  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.01 }}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      onClick={onClick}
      className={cn(
        "group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white/90 p-5 shadow-xs backdrop-blur-sm transition-all duration-300 hover:shadow-lg",
        styles.glow,
        onClick && "cursor-pointer",
        className
      )}
    >
      {/* Subtle top accent bar */}
      <div
        className={cn(
          "absolute top-0 left-0 right-0 h-[3px] opacity-75 transition-opacity group-hover:opacity-100",
          styles.borderTop.replace("border-t-", "bg-")
        )}
      />

      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </p>
        <div
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
            styles.iconBg,
            styles.iconColor
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          <span ref={valueRef}>{value}</span>
        </div>
        {badge && (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
              styles.badgeBg,
              styles.badgeText
            )}
          >
            {badge}
          </span>
        )}
      </div>

      {(description || trend) && (
        <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
          {trend && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
                trend.value >= 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              )}
            >
              {trend.value >= 0 ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              {Math.abs(trend.value)}%
            </span>
          )}
          <span className="truncate">{trend ? trend.label : description}</span>
        </div>
      )}
    </motion.div>
  );
}
