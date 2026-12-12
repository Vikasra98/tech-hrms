import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Mail,
  Building2,
  Calendar,
  Save,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { profileApi, employeesApi, usersApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [newPassword, setNewPassword] = useState("");
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  // Query employee extra profile if role is employee
  const { data: employeeData } = useQuery({
    queryKey: ["employee-self-profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const res = await employeesApi.getAll();
      const list = res?.data || [];
      return list.find((e: any) => e.email === user?.email || e.id === user?.employeeId) || null;
    },
    enabled: user?.role === "employee",
  });

  // Update profile name
  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      if (!user) return;
      await usersApi.update(user.id, { fullName });
      await refreshUser();
    },
    onSuccess: () => {
      toast.success("Profile information updated");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update profile");
    },
  });

  // Password update
  const handlePasswordUpdate = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setIsUpdatingPass(true);
    try {
      await profileApi.changePassword({ new_password: newPassword });
      setNewPassword("");
      toast.success("Password updated successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to update password");
    } finally {
      setIsUpdatingPass(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="My Profile & Account Settings"
        description="Manage your identity credentials, contact details, and security parameters."
      />

      {/* Profile Overview Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <Avatar className="h-20 w-20 border-2 border-primary/20 shadow-xs">
              <AvatarImage src={user?.avatarUrl || undefined} />
              <AvatarFallback className="bg-primary text-xl font-bold text-white">
                {user?.fullName?.slice(0, 2).toUpperCase() || "BT"}
              </AvatarFallback>
            </Avatar>
            <div className="text-center sm:text-left space-y-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="text-xl font-bold text-slate-800">{user?.fullName}</h2>
                <StatusBadge status={user?.role || "employee"} variant="info" />
              </div>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
              {employeeData && (
                <p className="text-xs font-medium text-slate-600 mt-1">
                  ID: <span className="font-mono text-slate-800">{employeeData.employee_code}</span> •{" "}
                  {employeeData.designation} • Vendor: {employeeData.vendors?.name}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Basic Details Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Personal Information</CardTitle>
            <CardDescription>Update your display name</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Full Name</Label>
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email Address (Immutable)</Label>
              <Input value={user?.email || ""} disabled className="bg-slate-50 text-slate-500" />
            </div>
            <Button
              size="sm"
              onClick={() => updateProfileMutation.mutate()}
              disabled={updateProfileMutation.isPending}
            >
              <Save className="mr-1.5 h-3.5 w-3.5" /> Save Changes
            </Button>
          </CardContent>
        </Card>

        {/* Change Password Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Security & Password</CardTitle>
            <CardDescription>Update your account authentication secret</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">New Password</Label>
              <Input
                type="password"
                placeholder="••••••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handlePasswordUpdate}
              disabled={isUpdatingPass || !newPassword}
            >
              <KeyRound className="mr-1.5 h-3.5 w-3.5" /> Update Password
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
