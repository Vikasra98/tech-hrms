import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { routeTree } from "@/routeTree.gen";
import {
  buildSummaryReportFromLocal,
  formatAmount2,
  formatSharePct,
} from "@/lib/summary-report-analytics";
import { getClients, getMonthlyPnL, getProjects } from "@/lib/client-project-pnl-store";
import { canAccess, routeToModule } from "@/lib/permissions";
import { computeCalloutLayouts } from "@/components/reports/SummaryPieCard";

describe("Summary Report Analytics", () => {
  it("formats percentages safely without NaN when total is 0", () => {
    expect(formatSharePct(0, 0)).toBe("0.00%");
    expect(formatSharePct(1300, 1300)).toBe("100.00%");
    expect(formatSharePct(2503.81, 4368.81)).toBe("57.31%");
  });

  it("formats currency amounts with 2 decimal places", () => {
    expect(formatAmount2(0)).toBe("0.00");
    expect(formatAmount2(5670)).toBe("5,670.00");
  });

  it("aggregates local project & P&L data cleanly with date filtering", () => {
    const clients = getClients();
    const projects = getProjects();
    const pnlRecords = getMonthlyPnL();

    const allData = buildSummaryReportFromLocal({
      clients,
      projects,
      pnlRecords,
    });

    expect(allData.billingSummary.totalInvoiceQty).toBe(pnlRecords.length);
    expect(allData.billingSummary.totalProjectQty).toBe(projects.length);
    expect(allData.grandRevenue.grandBaseBilling).toBeGreaterThan(0);
    expect(allData.expenseWiseSum.length).toBeGreaterThan(0);

    // Filter to March 2026 only
    const marchData = buildSummaryReportFromLocal({
      from: "2026-03-01",
      to: "2026-03-31",
      clients,
      projects,
      pnlRecords,
    });

    expect(marchData.billingSummary.totalInvoiceQty).toBe(2);
    expect(marchData.grandRevenue.grandBaseBilling).toBe(104856 + 185000);
  });

  it("matches /summary-report route and enforces permissions", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/summary-report");
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);

    expect(routeToModule("/summary-report")).toBe("reports");
    expect(canAccess("superadmin", "reports")).toBe(true);
    expect(canAccess("accountant", "reports")).toBe(true);
    expect(canAccess("employee", "reports")).toBe(false);
  });

  it("places single-slice 100% callout labels within chart bounds without clipping", () => {
    const layouts = computeCalloutLayouts(
      [{ name: "Bank / Paid", value: 310000, color: "#0088FE" }],
      310000
    );
    expect(layouts).toHaveLength(1);
    expect(layouts[0]?.side).toBe("left");
    // In a 330px+ container (cx >= 165), exRel = -74 leaves >= 91px for the label text
    expect(layouts[0]?.exRel).toBeCloseTo(-74, 5);
    expect(layouts[0]?.eyRel).toBeCloseTo(0, 5);
  });

  it("separates clustered small-slice callout labels vertically to prevent overlap", () => {
    const items = [
      { name: "Main", value: 850000, color: "#0088FE" },
      { name: "EPF", value: 18000, color: "#00C49F" },
      { name: "ESIC", value: 12000, color: "#FFBB28" },
      { name: "PT", value: 2500, color: "#FF8042" },
      { name: "LEF", value: 1500, color: "#6366F1" },
      { name: "Other", value: 8000, color: "#EC4899" },
    ];
    const total = items.reduce((sum, item) => sum + item.value, 0);
    const layouts = computeCalloutLayouts(items, total);

    const rightSide = layouts.filter((l) => l.side === "right").sort((a, b) => a.eyRel - b.eyRel);
    expect(rightSide.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < rightSide.length; i++) {
      expect(rightSide[i]!.eyRel - rightSide[i - 1]!.eyRel).toBeGreaterThanOrEqual(16);
    }
    for (const layout of layouts) {
      expect(Math.abs(layout.eyRel)).toBeLessThanOrEqual(88);
    }
  });
});
