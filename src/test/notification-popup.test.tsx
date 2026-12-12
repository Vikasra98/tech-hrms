import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NotificationPopupMonitor } from "@/components/layout/NotificationPopupMonitor";
import { notificationsApi } from "@/lib/api-client";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("@/lib/api-client", () => ({
  notificationsApi: {
    getAll: vi.fn(),
    markAsRead: vi.fn().mockResolvedValue({ success: true }),
    markAllAsRead: vi.fn().mockResolvedValue({ success: true }),
  },
}));

describe("NotificationPopupMonitor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  const renderMonitor = (role: "superadmin" | "hr" | "accountant" | "operator" | "employee" = "superadmin") => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    return render(
      <QueryClientProvider client={queryClient}>
        <NotificationPopupMonitor
          user={{
            id: `user-${role}`,
            email: `${role}@techrefresh.com`,
            fullName: role.toUpperCase(),
            role,
          }}
        />
      </QueryClientProvider>
    );
  };

  it("opens popup dialog for unread role-dependent approval notification and navigates on Check & Open", async () => {
    vi.mocked(notificationsApi.getAll).mockResolvedValue({
      success: true,
      data: [
        {
          id: "notif-1",
          title: "Payroll Approval Required",
          message: "Payroll batch for VMART (2026-12) has been submitted and is awaiting approval.",
          type: "warning",
          is_read: false,
          link: "/payroll",
          created_at: new Date().toISOString(),
        },
      ],
    });

    renderMonitor("superadmin");

    expect(await screen.findByText("Payroll Approval Required")).toBeInTheDocument();
    expect(screen.getByText("Action / Approval Required")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Check & Open/i }));

    await waitFor(() => {
      expect(notificationsApi.markAsRead).toHaveBeenCalledWith("notif-1");
      expect(mockNavigate).toHaveBeenCalledWith({ to: "/payroll" });
    });
  });

  it("snoozes popup for current session when Later is clicked", async () => {
    vi.mocked(notificationsApi.getAll).mockResolvedValue({
      success: true,
      data: [
        {
          id: "notif-2",
          title: "Leave Approval Required",
          message: "Employee submitted casual leave request.",
          type: "warning",
          is_read: false,
          link: "/leave",
          created_at: new Date().toISOString(),
        },
      ],
    });

    renderMonitor("hr");

    expect(await screen.findByText("Leave Approval Required")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Later/i }));

    await waitFor(() => {
      expect(screen.queryByText("Leave Approval Required")).not.toBeInTheDocument();
    });
    expect(notificationsApi.markAsRead).not.toHaveBeenCalled();
  });
});
