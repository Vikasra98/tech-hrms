import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Shield,
  UserCheck,
  Calculator,
  User,
  Plus,
  Search,
  CheckCircle2,
  Edit,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import { usersApi } from "@/lib/api-client";
import type { AppRole } from "@/lib/constants";

export const Route = createFileRoute("/_app/users")({
  component: UserManagementPage,
});

function UserManagementPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    role: "hr",
    status: "active",
    password: "",
  });

  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
    role: "hr" as AppRole,
  });

  // Query users and roles
  const { data: usersList = [], isLoading } = useQuery({
    queryKey: ["admin-users-list"],
    queryFn: async () => {
      try {
        const res = await usersApi.getAll();
        return res?.data || [];
      } catch (err) {
        console.error("Failed to load users:", err);
        return [];
      }
    },
  });

  // Create user across any enterprise role
  const createUserMutation = useMutation({
    mutationFn: async () => {
      if (!form.email || !form.password || !form.fullName) {
        throw new Error("All fields are required");
      }

      await usersApi.create({
        email: form.email,
        password: form.password,
        name: form.fullName,
        role: form.role,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
      setIsAddOpen(false);
      setForm({ email: "", password: "", fullName: "", role: "hr" });
      toast.success("User account created successfully");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create user");
    },
  });

  // Update User Mutation
  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof editForm }) => {
      if (!data.fullName || !data.email) {
        throw new Error("Name and email are required.");
      }
      const payload: any = {
        name: data.fullName,
        full_name: data.fullName,
        email: data.email,
        role: data.role,
        status: data.status,
      };
      if (data.password && data.password.trim() !== "") {
        if (data.password.trim().length < 6) {
          throw new Error("Password must be at least 6 characters long.");
        }
        payload.password = data.password.trim();
      }
      await usersApi.update(id, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
      setEditUser(null);
      toast.success("User account updated successfully");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update user");
    },
  });

  if (user && user.role !== "superadmin") {
    return (
      <EmptyState
        icon={Shield}
        title="Access Restricted"
        description="User and role administration is exclusive to the Superadmin."
      />
    );
  }

  const filtered = usersList.filter((u: any) => {
    const name = u.full_name || u.name || "";
    const email = u.email || "";
    return name.toLowerCase().includes(searchTerm.toLowerCase()) || email.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const handleExportUsersExcel = () => {
    exportToExcel(
      "System_Users",
      filtered.map((u: any, idx: number) => ({
        "S No.": idx + 1,
        "Full Name": u.full_name || u.name || "User",
        Email: u.email || "",
        Role: u.role || u.user_roles?.[0]?.role || "employee",
        "Created Date": u.created_at ? format(new Date(u.created_at), "dd MMM yyyy") : "—",
        Status: u.status || "active",
      })),
      "Users"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="User & Access Control (RBAC)"
        description="Provision user accounts across all roles and supervise role permissions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportUsersExcel} />
            <Button onClick={() => setIsAddOpen(true)} size="sm">
              <Plus className="mr-1.5 h-4 w-4" /> Provision User
            </Button>
          </div>
        }
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input
          placeholder="Search user name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9 text-sm"
        />
      </div>

      {isLoading ? (
        <LoadingState message="Loading authenticated accounts..." />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">User Details</TableHead>
                <TableHead className="font-semibold">Email</TableHead>
                <TableHead className="font-semibold">Assigned Role</TableHead>
                <TableHead className="font-semibold">Created Date</TableHead>
                <TableHead className="text-center font-semibold">Status</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((u: any) => {
                const role = u.role || u.user_roles?.[0]?.role || "employee";
                const displayName = u.full_name || u.name || "User";
                const dateStr = u.created_at ? format(new Date(u.created_at), "dd MMM yyyy") : "—";
                return (
                  <TableRow key={u.id} className="hover:bg-slate-50/50">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
                          {displayName.slice(0, 2).toUpperCase()}
                        </div>
                        <span className="font-semibold text-slate-800 text-xs">{displayName}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-mono text-slate-600">{u.email}</span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={role} variant="info" />
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-500">
                        {dateStr}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={`inline-flex items-center gap-1 text-xs font-medium capitalize ${
                        u.status === "inactive" || u.status === "suspended" ? "text-slate-400" : "text-emerald-600"
                      }`}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> {u.status || "active"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs font-medium gap-1.5 hover:border-blue-400 hover:text-blue-600"
                        onClick={() => {
                          setEditUser(u);
                          setEditForm({
                            fullName: u.full_name || u.name || "",
                            email: u.email || "",
                            role: u.role || u.user_roles?.[0]?.role || "hr",
                            status: u.status || "active",
                            password: "",
                          });
                        }}
                      >
                        <Edit className="h-3.5 w-3.5" /> Update
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Provision User Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Provision User Account</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Full Name *</Label>
              <Input
                placeholder="e.g. Ramesh Chandra"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                autoComplete="off"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email Address *</Label>
              <Input
                type="email"
                placeholder="r.chandra@techrefresh.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                autoComplete="off"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Initial Password *</Label>
              <Input
                type="password"
                placeholder="••••••••••••"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Assigned Role *</Label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as AppRole })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="superadmin">Superadmin</option>
                <option value="hr">Human Resources (HR)</option>
                <option value="accountant">Accountant / Finance</option>
                <option value="operator">Data Operator</option>
                <option value="employee">Employee</option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createUserMutation.mutate()}
              disabled={createUserMutation.isPending || !form.email || !form.password}
            >
              {createUserMutation.isPending ? "Provisioning..." : "Create Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update User Modal */}
      <Dialog open={!!editUser} onOpenChange={() => setEditUser(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Update User Account & Permissions</DialogTitle>
          </DialogHeader>

          {editUser && (
            <div className="space-y-4 py-2">
              <div className="space-y-1">
                <Label className="text-xs">Full Name *</Label>
                <Input
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  placeholder="e.g. Ramesh Chandra"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Email Address *</Label>
                <Input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  placeholder="user@techrefresh.com"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Assigned Role *</Label>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                    className="h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
                  >
                    <option value="superadmin">Superadmin</option>
                    <option value="hr">HR Staff</option>
                    <option value="accountant">Accountant</option>
                    <option value="operator">Data Operator</option>
                    <option value="employee">Employee</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Account Status *</Label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Reset Password (Optional)</Label>
                <Input
                  type="password"
                  placeholder="Leave empty to keep existing password"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                />
                <span className="text-[10px] text-slate-400">
                  Only enter a new password if you want to override the user's password.
                </span>
              </div>

              <DialogFooter className="pt-2">
                <Button variant="outline" size="sm" onClick={() => setEditUser(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="bg-primary"
                  onClick={() =>
                    updateUserMutation.mutate({
                      id: editUser.id,
                      data: editForm,
                    })
                  }
                  disabled={updateUserMutation.isPending || !editForm.fullName || !editForm.email}
                >
                  {updateUserMutation.isPending ? "Updating..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
