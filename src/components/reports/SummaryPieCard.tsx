import { useMemo } from "react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { formatAmount2, formatSharePct, type PieSliceItem } from "@/lib/summary-report-analytics";

interface SummaryPieCardProps {
  items: PieSliceItem[];
  emptyLabel?: string;
}

const RADIAN = Math.PI / 180;
const PIE_OUTER_RADIUS = 50;
const CHART_HEIGHT = 220;
const ELBOW_OFFSET = 12;
const HORIZONTAL_TICK = 12;
const MIN_LABEL_GAP = 16;
const MAX_VERTICAL_OFFSET = 88;

export interface CalloutLayout {
  index: number;
  side: "left" | "right";
  sxRel: number;
  syRel: number;
  mxRel: number;
  myRel: number;
  exRel: number;
  eyRel: number;
}

/**
 * Computes non-overlapping outer callout coordinates (relative to pie center)
 * for every positive slice so labels never clip or collide.
 */
export function computeCalloutLayouts(
  positiveItems: PieSliceItem[],
  totalAbs: number,
  outerRadius: number = PIE_OUTER_RADIUS
): CalloutLayout[] {
  if (positiveItems.length === 0 || totalAbs <= 0) return [];

  let currentAngle = 0;
  const raw = positiveItems.map((item, index) => {
    const value = Math.max(0, Number(item.value) || 0);
    const sweep = (value / totalAbs) * 360;
    const midAngle = currentAngle + sweep / 2;
    currentAngle += sweep;

    const sin = Math.sin(-RADIAN * midAngle);
    const cos = Math.cos(-RADIAN * midAngle);
    const side: "left" | "right" = cos >= 0 ? "right" : "left";
    const sxRel = outerRadius * cos;
    const syRel = outerRadius * sin;
    const mxRel = (outerRadius + ELBOW_OFFSET) * cos;
    const myRel = (outerRadius + ELBOW_OFFSET) * sin;

    return {
      index,
      side,
      sxRel,
      syRel,
      mxRel,
      myRel,
      eyRel: Math.max(-MAX_VERTICAL_OFFSET, Math.min(MAX_VERTICAL_OFFSET, myRel)),
    };
  });

  const distributeSide = (group: typeof raw) => {
    if (group.length === 0) return;
    group.sort((a, b) => a.myRel - b.myRel);

    for (let i = 1; i < group.length; i++) {
      const prev = group[i - 1]!;
      const curr = group[i]!;
      if (curr.eyRel - prev.eyRel < MIN_LABEL_GAP) {
        curr.eyRel = prev.eyRel + MIN_LABEL_GAP;
      }
    }

    const last = group[group.length - 1]!;
    if (last.eyRel > MAX_VERTICAL_OFFSET) {
      last.eyRel = MAX_VERTICAL_OFFSET;
      for (let i = group.length - 2; i >= 0; i--) {
        const next = group[i + 1]!;
        const curr = group[i]!;
        if (next.eyRel - curr.eyRel < MIN_LABEL_GAP) {
          curr.eyRel = next.eyRel - MIN_LABEL_GAP;
        }
      }
    }

    const first = group[0]!;
    if (first.eyRel < -MAX_VERTICAL_OFFSET) {
      first.eyRel = -MAX_VERTICAL_OFFSET;
      for (let i = 1; i < group.length; i++) {
        const prev = group[i - 1]!;
        const curr = group[i]!;
        if (curr.eyRel - prev.eyRel < MIN_LABEL_GAP) {
          curr.eyRel = prev.eyRel + MIN_LABEL_GAP;
        }
      }
    }
  };

  distributeSide(raw.filter((item) => item.side === "left"));
  distributeSide(raw.filter((item) => item.side === "right"));

  const clearanceRadius = outerRadius + 8;
  return raw
    .sort((a, b) => a.index - b.index)
    .map((item) => {
      const minClearance =
        Math.abs(item.eyRel) < clearanceRadius
          ? Math.sqrt(clearanceRadius * clearanceRadius - item.eyRel * item.eyRel) + 10
          : 0;

      const exRel =
        item.side === "right"
          ? Math.max(item.mxRel + HORIZONTAL_TICK, minClearance)
          : Math.min(item.mxRel - HORIZONTAL_TICK, -minClearance);

      return {
        index: item.index,
        side: item.side,
        sxRel: item.sxRel,
        syRel: item.syRel,
        mxRel: item.mxRel,
        myRel: item.myRel,
        exRel,
        eyRel: item.eyRel,
      };
    });
}

/**
 * Renders a pie chart with outer callout labels alongside a boxed legend of colored percentage pills,
 * matching the analytics summary visual style.
 */
export function SummaryPieCard({ items, emptyLabel = "No values in selected range" }: SummaryPieCardProps) {
  const totalAbs = items.reduce((sum, item) => sum + Math.max(0, Number(item.value) || 0), 0);
  const positiveItems = useMemo(
    () => items.filter((item) => Number(item.value) > 0),
    [items]
  );
  const hasChartData = positiveItems.length > 0 && totalAbs > 0;

  const calloutLayouts = useMemo(
    () => computeCalloutLayouts(positiveItems, totalAbs, PIE_OUTER_RADIUS),
    [positiveItems, totalAbs]
  );

  const renderCustomCalloutLabel = (props: any) => {
    const { cx, cy, value, fill, index } = props;
    if (!value || Number(value) <= 0) return null;

    const layout = calloutLayouts[index];
    if (!layout) return null;

    const sx = cx + layout.sxRel;
    const sy = cy + layout.syRel;
    const mx = cx + layout.mxRel;
    const my = cy + layout.myRel;
    const ex = cx + layout.exRel;
    const ey = cy + layout.eyRel;
    const isRight = layout.side === "right";
    const textAnchor = isRight ? "start" : "end";

    return (
      <g>
        <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" strokeWidth={1.25} />
        <text
          x={ex + (isRight ? 4 : -4)}
          y={ey}
          dy={4}
          textAnchor={textAnchor}
          fill={fill}
          className="text-[11px] font-semibold"
        >
          {formatAmount2(value)}
        </text>
      </g>
    );
  };

  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-4 w-full">
      <div
        className="w-full sm:w-[320px] lg:w-full xl:w-[330px] 2xl:w-[360px] max-w-[360px] flex items-center justify-center shrink-0 [&_.recharts-wrapper]:overflow-visible [&_svg]:overflow-visible"
        style={{ height: `${CHART_HEIGHT}px` }}
      >
        {hasChartData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart style={{ overflow: "visible" }}>
              <Pie
                data={positiveItems}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={PIE_OUTER_RADIUS}
                stroke="#ffffff"
                strokeWidth={1.5}
                labelLine={false}
                label={renderCustomCalloutLabel}
                isAnimationActive={false}
              >
                {positiveItems.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val: any, name: any) => [
                  `₹ ${formatAmount2(Number(val))} (${formatSharePct(Number(val), totalAbs)})`,
                  String(name),
                ]}
                contentStyle={{
                  borderRadius: "0.5rem",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex flex-col items-center justify-center h-[130px] w-[130px] rounded-full border-2 border-dashed border-slate-200 bg-slate-50/70 text-center px-3">
            <span className="text-[11px] font-medium text-slate-400">{emptyLabel}</span>
          </div>
        )}
      </div>

      {/* Boxed Legend with Colored Percentage Pills */}
      {items.length > 0 && (
        <div className="w-full sm:w-auto lg:w-full xl:w-auto min-w-[175px] max-w-[250px] rounded-md border border-slate-200 bg-white divide-y divide-slate-100 shadow-2xs">
          {items.map((item) => (
            <div key={item.name} className="px-2.5 py-1.5 flex items-center justify-center">
              <span
                className="inline-block w-full text-center rounded px-2.5 py-0.5 text-[11px] font-bold text-white shadow-2xs truncate"
                style={{ backgroundColor: item.color }}
                title={`${item.name} - ${formatSharePct(Math.max(0, item.value), totalAbs)}`}
              >
                {item.name}-{formatSharePct(Math.max(0, item.value), totalAbs)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
