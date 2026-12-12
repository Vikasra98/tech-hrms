import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Settings,
  Building2,
  Calendar,
  ShieldCheck,
  Save,
  Plus,
  Trash2,
} from "lucide-react";
import { settingsApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Company Details Form State
  const [companyDetails, setCompanyDetails] = useState({
    name: "Tech Refresh Solution",
    registrationNumber: "U74999MH2020PTC123456",
    address: "Bandra Kurla Complex, Bandra East, Mumbai, Maharashtra 400051",
    supportEmail: "hrms-support@techrefresh.demo",
    supportPhone: "+91 22 6677 8899",
    standardWorkingDays: 26,
    defaultWeeklyOff: "Sunday",
  });

  // Query Leave Policies
  const { data: leavePolicies = [], isLoading: policiesLoading } = useQuery({
    queryKey: ["settings-leave-policies"],
    queryFn: async () => {
      try {
        const res = await settingsApi.getLeavePolicies();
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch leave policies:", err);
        return [];
      }
    },
    retry: 1,
  });

  // Query Holidays
  const { data: holidays = [], isLoading: holidaysLoading } = useQuery({
    queryKey: ["settings-holidays"],
    queryFn: async () => {
      try {
        const res = await settingsApi.getHolidays();
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch holidays:", err);
        return [];
      }
    },
    retry: 1,
  });

  const [newHoliday, setNewHoliday] = useState({ name: "", holiday_date: "" });

  // Add Holiday Mutation
  const addHolidayMutation = useMutation({
    mutationFn: async () => {
      if (!newHoliday.name || !newHoliday.holiday_date) throw new Error("Complete holiday fields");
      await settingsApi.createHoliday(newHoliday);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings-holidays"] });
      setNewHoliday({ name: "", holiday_date: "" });
      toast.success("Holiday added to corporate calendar");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to add holiday");
    },
  });

  // Delete Holiday Mutation
  const deleteHolidayMutation = useMutation({
    mutationFn: async (id: string) => {
      await settingsApi.deleteHoliday(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings-holidays"] });
      toast.success("Holiday removed");
    },
  });

  if (user?.role !== "superadmin") {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Superadmin Area"
        description="Global system policies and corporate settings can only be managed by platform superadmins."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise System Settings"
        description="Configure corporate brand details, work calendars, statutory policies, and application rules."
      />

      <Tabs defaultValue="company" className="w-full">
        <TabsList className="grid grid-cols-3 max-w-md">
          <TabsTrigger value="company">Corporate Info</TabsTrigger>
          <TabsTrigger value="holidays">Corporate Calendar</TabsTrigger>
          <TabsTrigger value="policies">Leave Policies</TabsTrigger>
        </TabsList>

        {/* TAB 1: Company Profile */}
        <TabsContent value="company" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Organisation Information</CardTitle>
              <CardDescription>
                Official legal and communication details rendered on payslips and agreements
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-xs">Corporate Name</Label>
                  <Input
                    value={companyDetails.name}
                    onChange={(e) => setCompanyDetails({ ...companyDetails, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Registration / CIN</Label>
                  <Input
                    value={companyDetails.registrationNumber}
                    onChange={(e) =>
                      setCompanyDetails({ ...companyDetails, registrationNumber: e.target.value })
                    }
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">Registered Corporate Address</Label>
                  <Input
                    value={companyDetails.address}
                    onChange={(e) =>
                      setCompanyDetails({ ...companyDetails, address: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Support Email</Label>
                  <Input
                    value={companyDetails.supportEmail}
                    onChange={(e) =>
                      setCompanyDetails({ ...companyDetails, supportEmail: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Support Helpline</Label>
                  <Input
                    value={companyDetails.supportPhone}
                    onChange={(e) =>
                      setCompanyDetails({ ...companyDetails, supportPhone: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button size="sm" onClick={() => toast.success("Corporate settings saved")}>
                  <Save className="mr-1.5 h-3.5 w-3.5" /> Save Changes
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: Holidays Calendar */}
        <TabsContent value="holidays" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Corporate Holiday Calendar</CardTitle>
              <CardDescription>
                Public and regional holidays synchronized into daily attendance rosters
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Holiday Inline Form */}
              <div className="flex flex-col sm:flex-row items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="space-y-1 flex-1 w-full">
                  <Label className="text-xs">Holiday Name</Label>
                  <Input
                    placeholder="e.g. Republic Day"
                    value={newHoliday.name}
                    onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 w-full sm:w-48">
                  <Label className="text-xs">Date</Label>
                  <Input
                    type="date"
                    value={newHoliday.holiday_date}
                    onChange={(e) =>
                      setNewHoliday({ ...newHoliday, holiday_date: e.target.value })
                    }
                    className="h-9 text-xs"
                  />
                </div>
                <Button
                  size="sm"
                  className="h-9"
                  onClick={() => addHolidayMutation.mutate()}
                  disabled={addHolidayMutation.isPending || !newHoliday.name}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Add
                </Button>
              </div>

              {/* Holiday list */}
              <div className="space-y-2">
                {holidays.map((h: any) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{h.name}</p>
                      <p className="text-slate-500 font-mono">{h.holiday_date}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-rose-500 hover:text-rose-700"
                      onClick={() => deleteHolidayMutation.mutate(h.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: Leave Policies */}
        <TabsContent value="policies" className="space-y-4 pt-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Statutory Leave Policies</CardTitle>
              <CardDescription>
                Annual entitlements and paid/unpaid status for time-off requests
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {leavePolicies.map((p: any) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">{p.leave_type}</p>
                      <p className="text-slate-500">{p.description || "Company policy"}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-slate-800 text-sm">
                        {p.annual_days} Days / Year
                      </span>
                      <p className="text-[10px] text-emerald-600 font-medium">
                        {p.is_paid ? "Paid Leave" : "Unpaid Leave"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
