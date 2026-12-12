import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Plus,
  Search,
  Filter,
  MoreVertical,
  CheckCircle,
  XCircle,
  FileText,
  Users,
  Edit,
  Eye,
  Upload,
  Briefcase,
  Calendar,
  MapPin,
  Mail,
  Phone,
  Layers,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { BulkImportDialog, type ImportColumn } from "@/components/shared/BulkImportDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-export";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { clientsApi, projectsApi } from "@/lib/api-client";
import {
  getClients,
  saveClient,
  toggleClientStatus,
  getProjects,
  saveProject,
  deleteProject,
  type ClientMaster,
  type ClientProject,
} from "@/lib/client-project-pnl-store";

export const Route = createFileRoute("/_app/vendors")({
  component: ClientsAndVendorsPage,
});

function ClientsAndVendorsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperadmin = user?.role === "superadmin";
  const canManage = isSuperadmin || user?.role === "operator" || user?.role === "hr";

  const [activeTab, setActiveTab] = useState<"clients" | "projects">("clients");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedClientFilter, setSelectedClientFilter] = useState<string>("all");

  // Client Modals
  const [isAddClientOpen, setIsAddClientOpen] = useState(false);
  const [viewClient, setViewClient] = useState<ClientMaster | null>(null);
  const [editClient, setEditClient] = useState<ClientMaster | null>(null);
  const [confirmToggle, setConfirmToggle] = useState<{ id: string; status: string; name: string } | null>(null);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [isBulkImportProjectsOpen, setIsBulkImportProjectsOpen] = useState(false);

  // Project Modals
  const [isAddProjectOpen, setIsAddProjectOpen] = useState(false);
  const [editProject, setEditProject] = useState<ClientProject | null>(null);
  const [activeClientForProject, setActiveClientForProject] = useState<string>("");

  // Client Form State with District, Start Date & End Date
  const initialClientForm = {
    code: "",
    name: "",
    contact_person: "",
    mobile: "",
    email: "",
    address: "",
    city: "",
    district: "",
    state: "Uttar Pradesh",
    pincode: "",
    gst_number: "",
    pan_number: "",
    bank_account_name: "",
    bank_account_number: "",
    bank_ifsc: "",
    contract_start_date: new Date().toISOString().split("T")[0],
    contract_end_date: new Date(Date.now() + 365 * 86400000).toISOString().split("T")[0],
  };
  const [clientFormData, setClientFormData] = useState(initialClientForm);

  // Project Form State
  const initialProjectForm = {
    client_id: "",
    code: "",
    name: "",
    district: "",
    state: "Uttar Pradesh",
    site_location: "",
    official_email: "",
    start_date: new Date().toISOString().split("T")[0],
    end_date: "",
    billing_rate: 0,
    status: "active" as const,
    description: "",
  };
  const [projectFormData, setProjectFormData] = useState(initialProjectForm);

  // Query Clients (Combines Node.js Axios Backend and Local Store for maximum resilience)
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients-master-list"],
    queryFn: async () => {
      // 1. Try Node.js backend via Axios
      try {
        const res = await clientsApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          const apiClients: ClientMaster[] = res.data.map((c: any) => ({
            id: c.id,
            code: c.code,
            name: c.name,
            contact_person: c.contact_person || "",
            mobile: c.phone || "",
            email: c.email || "",
            address: c.address || "",
            city: c.city || "",
            district: c.district || "",
            state: c.state || "",
            pincode: c.pincode || "",
            gst_number: c.gst_number || "",
            pan_number: c.pan_number || "",
            bank_account_name: "",
            bank_account_number: "",
            bank_ifsc: "",
            contract_start_date: c.contract_start_date || "",
            contract_end_date: c.contract_end_date || "",
            status: c.status || "active",
            created_at: c.created_at || new Date().toISOString(),
            updated_at: c.updated_at || new Date().toISOString(),
          }));
          return apiClients;
        }
      } catch {
        // Backend offline or starting
      }

      // 2. Fallback to local store
      return getClients();
    },
  });

  // Query Projects
  const { data: projects = [] } = useQuery({
    queryKey: ["client-projects-list"],
    queryFn: async () => {
      try {
        const res = await projectsApi.getAll();
        if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
          return res.data.map((p: any) => ({
            id: p.id,
            client_id: p.client_id,
            client_name: p.client?.name || "",
            code: p.code,
            name: p.name,
            district: p.district || p.client?.district || "",
            site_location: p.location || "",
            start_date: p.start_date || "",
            end_date: p.end_date || "",
            status: p.status || "active",
            description: p.description || "",
            created_at: p.created_at || new Date().toISOString(),
            updated_at: p.updated_at || new Date().toISOString(),
          }));
        }
      } catch {
        // Backend offline
      }
      return getProjects();
    },
  });

  // Save Client Mutation
  const saveClientMutation = useMutation({
    mutationFn: async (payload: typeof clientFormData & { id?: string }) => {
      if (!payload.name?.trim()) throw new Error("Client Company Name is required");
      if (!payload.district?.trim()) throw new Error("District is required in Client Details");

      // Save to local store
      const saved = saveClient(payload);

      // Attempt sync to Node.js Sequelize Backend via Axios
      try {
        if (payload.id) {
          await clientsApi.update(payload.id, {
            name: payload.name,
            code: payload.code,
            district: payload.district,
            contract_start_date: payload.contract_start_date || null,
            contract_end_date: payload.contract_end_date || null,
            contact_person: payload.contact_person,
            email: payload.email,
            phone: payload.mobile,
            address: payload.address,
            city: payload.city,
            state: payload.state,
            pincode: payload.pincode,
            gst_number: payload.gst_number,
            pan_number: payload.pan_number,
            status: payload.status,
          });
        } else {
          await clientsApi.create({
            name: payload.name,
            code: payload.code,
            district: payload.district,
            contract_start_date: payload.contract_start_date || null,
            contract_end_date: payload.contract_end_date || null,
            contact_person: payload.contact_person,
            email: payload.email,
            phone: payload.mobile,
            address: payload.address,
            city: payload.city,
            state: payload.state,
            pincode: payload.pincode,
            gst_number: payload.gst_number,
            pan_number: payload.pan_number,
            status: payload.status,
          });
        }
      } catch {
        // Node backend not responding yet, cached locally
      }

      return saved;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients-master-list"] });
      queryClient.invalidateQueries({ queryKey: ["vendors-list"] });
      queryClient.invalidateQueries({ queryKey: ["vendors-active-list"] });
      setIsAddClientOpen(false);
      setEditClient(null);
      resetClientForm();
      toast.success(editClient ? "Client details updated successfully" : "Client Master record created");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to save client details");
    },
  });

  // Save Project Mutation
  const saveProjectMutation = useMutation({
    mutationFn: async (payload: typeof projectFormData & { id?: string }) => {
      if (!payload.client_id) throw new Error("Please select a parent client");
      if (!payload.name?.trim()) throw new Error("Project Name is required");

      const saved = saveProject(payload);

      // Attempt sync to Node.js Backend via Axios
      try {
        if (payload.id) {
          await projectsApi.update(payload.id, {
            client_id: payload.client_id,
            name: payload.name,
            code: payload.code,
            location: payload.site_location,
            district: payload.district,
            start_date: payload.start_date || null,
            end_date: payload.end_date || null,
            status: payload.status,
            description: payload.description,
          });
        } else {
          await projectsApi.create({
            client_id: payload.client_id,
            name: payload.name,
            code: payload.code,
            location: payload.site_location,
            district: payload.district,
            start_date: payload.start_date || null,
            end_date: payload.end_date || null,
            status: payload.status,
            description: payload.description,
          });
        }
      } catch {
        // Node backend not responding yet, cached locally
      }

      return saved;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client-projects-list"] });
      setIsAddProjectOpen(false);
      setEditProject(null);
      resetProjectForm();
      toast.success(editProject ? "Project updated successfully" : "New project onboarded under client");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to save project");
    },
  });

  // Toggle Client Status Mutation
  const toggleClientMutation = useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: "active" | "inactive" }) => {
      toggleClientStatus(id, newStatus);
      try {
        await clientsApi.update(id, { status: newStatus });
      } catch {
        // ignore
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients-master-list"] });
      setConfirmToggle(null);
      toast.success("Client status updated");
    },
  });

  const getNextClientCode = (clientList: ClientMaster[]) => {
    const numbers = clientList
      .map((c) => {
        const m = (c.code || "").match(/^CLT-(\d+)$/i);
        return m ? parseInt(m[1], 10) : null;
      })
      .filter((n): n is number => n !== null);

    let nextNum = 1;
    if (numbers.length > 0) {
      const max = Math.max(...numbers);
      if (max < 100) {
        nextNum = max + 1;
      } else {
        nextNum = clientList.length + 1;
      }
    } else {
      nextNum = clientList.length + 1;
    }

    let candidate = `CLT-${String(nextNum).padStart(3, "0")}`;
    while (clientList.some((c) => c.code?.toLowerCase() === candidate.toLowerCase())) {
      nextNum++;
      candidate = `CLT-${String(nextNum).padStart(3, "0")}`;
    }
    return candidate;
  };

  const getNextProjectCode = (projectList: ClientProject[], clientCode?: string) => {
    const cleanClient = clientCode ? clientCode.replace(/^(CLT|CLI)-?/i, "") : "";
    const prefix = cleanClient ? `PRJ-${cleanClient}` : "PRJ";

    const numbers = projectList
      .map((p) => {
        const m = (p.code || "").match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : null;
      })
      .filter((n): n is number => n !== null);

    let nextNum = 1;
    if (numbers.length > 0) {
      const max = Math.max(...numbers);
      if (max < 100) {
        nextNum = max + 1;
      } else {
        nextNum = projectList.length + 1;
      }
    } else {
      nextNum = projectList.length + 1;
    }

    let candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
    while (projectList.some((p) => p.code?.toLowerCase() === candidate.toLowerCase())) {
      nextNum++;
      candidate = `${prefix}-${String(nextNum).padStart(3, "0")}`;
    }
    return candidate;
  };

  const resetClientForm = () => {
    setClientFormData({
      ...initialClientForm,
      code: getNextClientCode(clients),
    });
  };

  const resetProjectForm = (targetClientId?: string) => {
    const parentId = targetClientId || activeClientForProject || clients[0]?.id || "";
    const parentClient = clients.find((c) => c.id === parentId);
    setProjectFormData({
      ...initialProjectForm,
      code: getNextProjectCode(projects, parentClient?.code),
      client_id: parentId,
      district: parentClient?.district || parentClient?.city || "",
      state: parentClient?.state || "Uttar Pradesh",
    });
  };

  const openAddClient = () => {
    setEditClient(null);
    resetClientForm();
    setIsAddClientOpen(true);
  };

  const openEditClient = (c: ClientMaster) => {
    setEditClient(c);
    setClientFormData({
      code: c.code || "",
      name: c.name || "",
      contact_person: c.contact_person || "",
      mobile: c.mobile || "",
      email: c.email || "",
      address: c.address || "",
      city: c.city || "",
      district: c.district || c.city || "",
      state: c.state || "Uttar Pradesh",
      pincode: c.pincode || "",
      gst_number: c.gst_number || "",
      pan_number: c.pan_number || "",
      bank_account_name: c.bank_account_name || "",
      bank_account_number: c.bank_account_number || "",
      bank_ifsc: c.bank_ifsc || "",
      contract_start_date: c.contract_start_date || "",
      contract_end_date: c.contract_end_date || "",
    });
    setIsAddClientOpen(true);
  };

  const openAddProjectForClient = (clientId: string) => {
    setActiveClientForProject(clientId);
    setEditProject(null);
    const parentClient = clients.find((c) => c.id === clientId);
    setProjectFormData({
      ...initialProjectForm,
      client_id: clientId,
      code: getNextProjectCode(projects, parentClient?.code),
      district: parentClient?.district || parentClient?.city || "",
      state: parentClient?.state || "Uttar Pradesh",
    });
    setIsAddProjectOpen(true);
  };

  const openEditProject = (p: ClientProject) => {
    setEditProject(p);
    setProjectFormData({
      client_id: p.client_id,
      code: p.code,
      name: p.name,
      district: p.district || "",
      state: p.state || "Uttar Pradesh",
      site_location: p.site_location || "",
      official_email: p.official_email || "",
      start_date: p.start_date || "",
      end_date: p.end_date || "",
      billing_rate: p.billing_rate || 0,
      status: p.status,
      description: p.description || "",
    });
    setIsAddProjectOpen(true);
  };

  // Bulk Import Definition
  const clientColumns: ImportColumn[] = [
    { key: "code", label: "Client Code", required: true, defaultValue: "CLT-UPAVP" },
    { key: "name", label: "Client Name", required: true, defaultValue: "Uttar Pradesh Awash Evam Vikash Parishad" },
    { key: "district", label: "District", required: true, defaultValue: "Bareilly" },
    { key: "state", label: "State", defaultValue: "Uttar Pradesh" },
    { key: "address", label: "Office Address", defaultValue: "Commercial Complex, Shivaji Chowk Rajendra Nagar" },
    { key: "city", label: "City", defaultValue: "Bareilly" },
    { key: "gst_number", label: "GSTIN", defaultValue: "09AAACU9876F1Z3" },
    { key: "pan_number", label: "PAN", defaultValue: "AAACU9876F" },
    { key: "contact_person", label: "Contact Person", defaultValue: "Harish Kumar" },
    { key: "mobile", label: "Mobile", defaultValue: "9876543210" },
    { key: "email", label: "Email", defaultValue: "upavp.bareilly@gov.in" },
    { key: "contract_start_date", label: "Start Date (YYYY-MM-DD)", defaultValue: "2024-07-01" },
    { key: "contract_end_date", label: "End Date (YYYY-MM-DD)", defaultValue: "2027-06-30" },
  ];

  const projectColumns: ImportColumn[] = [
    { key: "client_code", label: "Client Code", required: true, defaultValue: "CLT-UPAVP" },
    { key: "code", label: "Project Code", required: true, defaultValue: "PRJ-TRS-01" },
    { key: "name", label: "Project Name", required: true, defaultValue: "Bareilly Site Maintenance Workforce" },
    { key: "district", label: "District", defaultValue: "Bareilly" },
    { key: "location", label: "Site Location", defaultValue: "Sector 4 Industrial Park" },
    { key: "budget", label: "Project Budget (₹)", defaultValue: "500000" },
    { key: "status", label: "Status (active/completed)", defaultValue: "active" },
  ];

  const handleBulkImportClients = async (validRows: Record<string, any>[]) => {
    const payload = validRows.map((r) => ({
      code: r.code?.trim(),
      name: r.name?.trim(),
      district: r.district?.trim() || "Headquarters",
      state: r.state?.trim() || "Uttar Pradesh",
      address: r.address?.trim() || "",
      city: r.city?.trim() || "",
      gst_number: r.gst_number?.trim() || "",
      pan_number: r.pan_number?.trim() || "",
      contact_person: r.contact_person?.trim() || "",
      mobile: r.mobile?.trim() || "",
      email: r.email?.trim() || "",
      contract_start_date: r.contract_start_date?.trim() || new Date().toISOString().split("T")[0],
      contract_end_date: r.contract_end_date?.trim() || "",
      status: "active",
    }));

    try {
      await clientsApi.bulkCreate(payload);
    } catch (e) {
      console.warn("Backend API client bulkCreate failed, falling back to local store", e);
    }

    validRows.forEach((r) => {
      saveClient(r);
    });
    queryClient.invalidateQueries({ queryKey: ["clients-master-list"] });
    return { count: validRows.length };
  };

  const handleBulkImportProjects = async (validRows: Record<string, any>[]) => {
    const payload = validRows.map((r) => ({
      client_code: r.client_code?.trim(),
      client_id: r.client_id?.trim(),
      code: r.code?.trim(),
      name: r.name?.trim(),
      district: r.district?.trim() || "",
      location: r.location?.trim() || "",
      budget: Number(r.budget || 0),
      status: r.status?.trim() || "active",
    }));

    try {
      await projectsApi.bulkCreate(payload);
    } catch (e) {
      console.warn("Backend API projects bulkCreate failed, falling back to local store", e);
    }

    validRows.forEach((r) => {
      const client = clients.find((c) => c.code === r.client_code || c.id === r.client_id) || clients[0];
      if (client) {
        saveProject({
          client_id: client.id,
          code: r.code?.trim(),
          name: r.name?.trim(),
          location: r.location?.trim() || "",
          district: r.district?.trim() || client.district,
          budget: Number(r.budget || 0),
          status: "active",
        });
      }
    });
    queryClient.invalidateQueries({ queryKey: ["clients-master-list"] });
    return { count: validRows.length };
  };

  // Filter clients
  const filteredClients = clients.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.district.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.contact_person.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Filter projects
  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.district && p.district.toLowerCase().includes(searchTerm.toLowerCase())) ||
      p.client_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesClient = selectedClientFilter === "all" || p.client_id === selectedClientFilter;
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    return matchesSearch && matchesClient && matchesStatus;
  });

  const handleExportExcel = () => {
    if (activeTab === "clients") {
      exportToExcel(
        "Clients_Master",
        filteredClients.map((c, idx) => ({
          "S No.": idx + 1,
          Code: c.code,
          "Client Name": c.name,
          "Contact Person": c.contact_person || "",
          Mobile: c.mobile || "",
          Email: c.email || "",
          District: c.district || "",
          State: c.state || "",
          GSTIN: c.gst_number || "",
          "Start Date": c.contract_start_date || "",
          "End Date": c.contract_end_date || "",
          Status: c.status,
        })),
        "Clients"
      );
    } else {
      exportToExcel(
        "Projects_Directory",
        filteredProjects.map((p, idx) => ({
          "S No.": idx + 1,
          "Project Code": p.code,
          "Project Name": p.name,
          "Client Name": p.client_name,
          District: p.district || "",
          State: p.state || "",
          "Site Location": p.site_location || "",
          "Billing Rate": Number(p.billing_rate) || 0,
          "Start Date": p.start_date || "",
          "End Date": p.end_date || "",
          Status: p.status,
        })),
        "Projects"
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Master & Multi-Project Directory"
        description="Comprehensive principal client master with district mapping, contract dates, and multi-project allocation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton
              onClick={handleExportExcel}
              label={`Export ${activeTab === "clients" ? "Clients" : "Projects"} Excel`}
            />
            {canManage && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (activeTab === "clients") {
                      setIsBulkImportOpen(true);
                    } else {
                      setIsBulkImportProjectsOpen(true);
                    }
                  }}
                  className="gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5 text-blue-600" /> Bulk Import {activeTab === "clients" ? "Clients" : "Projects"}
                </Button>
                <Button onClick={openAddClient} size="sm">
                  <Plus className="mr-1.5 h-4 w-4" /> Add New Client
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Tabs: Clients vs Projects */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as any)} className="w-full">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-3">
          <TabsList className="grid w-full sm:w-[380px] grid-cols-2">
            <TabsTrigger value="clients" className="gap-2 text-xs">
              <Building2 className="h-4 w-4" /> Client Master ({clients.length})
            </TabsTrigger>
            <TabsTrigger value="projects" className="gap-2 text-xs">
              <Briefcase className="h-4 w-4" /> Projects Directory ({projects.length})
            </TabsTrigger>
          </TabsList>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder={activeTab === "clients" ? "Search client, district, code..." : "Search project, site, district..."}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 text-xs h-8"
              />
            </div>

            {activeTab === "projects" && (
              <select
                value={selectedClientFilter}
                onChange={(e) => setSelectedClientFilter(e.target.value)}
                className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="all">All Clients</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-input bg-white px-2.5 py-1 text-xs shadow-xs focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* ─── TAB 1: CLIENT MASTER ────────────────────────────────────────── */}
        <TabsContent value="clients" className="mt-4 space-y-4">
          {isLoading ? (
            <LoadingState message="Loading Client Master..." />
          ) : filteredClients.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No clients found"
              description="Create a new client or adjust your search filters."
              action={
                canManage ? (
                  <Button onClick={openAddClient} size="sm">
                    Add Client
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75">
                    <TableHead className="font-semibold">Client Code & Name</TableHead>
                    <TableHead className="font-semibold">District & State</TableHead>
                    <TableHead className="font-semibold">Contract Dates</TableHead>
                    <TableHead className="font-semibold">GSTIN / PAN</TableHead>
                    <TableHead className="font-semibold text-center">Projects</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="text-right font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClients.map((client) => {
                    const clientProjects = projects.filter((p) => p.client_id === client.id);
                    return (
                      <TableRow key={client.id} className="hover:bg-slate-50/50">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 font-bold text-xs">
                              {client.code?.slice(-3) || "CLT"}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800 text-sm">{client.name}</p>
                              <div className="flex items-center gap-2 text-xs text-slate-500">
                                <span>{client.code}</span>
                                {client.contact_person && (
                                  <>
                                    <span>•</span>
                                    <span>{client.contact_person}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs text-slate-800 font-medium">
                            <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                            <span>{client.district || client.city || "—"}</span>
                          </div>
                          <p className="text-[11px] text-slate-500">{client.state || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">
                            <span className="text-emerald-700 font-medium">
                              Start: {client.contract_start_date || "—"}
                            </span>
                            <br />
                            <span className="text-slate-500 text-[11px]">
                              End: {client.contract_end_date || "Open"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-xs font-mono text-slate-800">{client.gst_number || "—"}</p>
                          <p className="text-[10px] font-mono text-slate-400">{client.pan_number || ""}</p>
                        </TableCell>
                        <TableCell className="text-center">
                          <button
                            onClick={() => {
                              setSelectedClientFilter(client.id);
                              setActiveTab("projects");
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-50 hover:bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 transition-colors"
                          >
                            <Briefcase className="h-3 w-3" />
                            {clientProjects.length} Projects
                          </button>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={client.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onClick={() => setViewClient(client)}>
                                <Eye className="mr-2 h-4 w-4 text-slate-500" /> View Client & Projects
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openAddProjectForClient(client.id)}>
                                <Briefcase className="mr-2 h-4 w-4 text-indigo-500" /> + Add Project
                              </DropdownMenuItem>
                              {canManage && (
                                <>
                                  <DropdownMenuItem onClick={() => openEditClient(client)}>
                                    <Edit className="mr-2 h-4 w-4 text-slate-500" /> Edit Client
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      setConfirmToggle({
                                        id: client.id,
                                        status: client.status === "active" ? "inactive" : "active",
                                        name: client.name,
                                      })
                                    }
                                    className={client.status === "active" ? "text-rose-600" : "text-emerald-600"}
                                  >
                                    {client.status === "active" ? (
                                      <>
                                        <XCircle className="mr-2 h-4 w-4" /> Deactivate
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle className="mr-2 h-4 w-4" /> Activate
                                      </>
                                    )}
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* ─── TAB 2: PROJECTS DIRECTORY (Multiple Projects per Client) ──────── */}
        <TabsContent value="projects" className="mt-4 space-y-4">
          <div className="flex items-center justify-between bg-blue-50/60 border border-blue-200/60 rounded-lg p-3 text-xs text-blue-800">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>
                <strong>Multi-Project Architecture:</strong> A single principal client can host multiple independent projects, sites, and billing contracts.
              </span>
            </div>
            {canManage && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setActiveClientForProject(clients[0]?.id || "");
                  setEditProject(null);
                  resetProjectForm();
                  setIsAddProjectOpen(true);
                }}
                className="h-7 text-xs bg-white"
              >
                + New Project
              </Button>
            )}
          </div>

          {filteredProjects.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No projects found"
              description="Add a new project to allocate manpower, site supervision, and billing."
              action={
                canManage ? (
                  <Button
                    onClick={() => {
                      setActiveClientForProject(clients[0]?.id || "");
                      resetProjectForm();
                      setIsAddProjectOpen(true);
                    }}
                    size="sm"
                  >
                    Add Project
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75">
                    <TableHead className="font-semibold">Project Code & Name</TableHead>
                    <TableHead className="font-semibold">Principal Client</TableHead>
                    <TableHead className="font-semibold">District & Site Location</TableHead>
                    <TableHead className="font-semibold">Official Email</TableHead>
                    <TableHead className="font-semibold">Contract Timeline</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="text-right font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProjects.map((project) => (
                    <TableRow key={project.id} className="hover:bg-slate-50/50">
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700 font-bold text-xs">
                            {project.code?.slice(-3) || "PRJ"}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800 text-xs">{project.name}</p>
                            <p className="text-[11px] font-mono text-slate-500">{project.code}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium text-slate-700">{project.client_name}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-slate-800 font-medium">
                          {project.district ? `${project.district}, ${project.state || ""}` : "—"}
                        </p>
                        <p className="text-[11px] text-slate-500 line-clamp-1 max-w-[240px]">
                          {project.site_location || "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-slate-600 font-mono">{project.official_email || "—"}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-emerald-700 font-medium">{project.start_date || "—"}</p>
                        <p className="text-[11px] text-slate-500">to {project.end_date || "Ongoing"}</p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={project.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {canManage && (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => openEditProject(project)}
                            >
                              <Edit className="h-3.5 w-3.5 text-slate-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-rose-600"
                              onClick={() => {
                                deleteProject(project.id);
                                queryClient.invalidateQueries({ queryKey: ["client-projects-list"] });
                                toast.success("Project removed");
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── ADD / EDIT CLIENT MODAL (with District, Start Date, End Date) ──── */}
      <Dialog open={isAddClientOpen} onOpenChange={setIsAddClientOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editClient ? "Edit Client Master Details" : "Create Principal Client Master Record"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">Client Code *</Label>
              <Input
                value={clientFormData.code}
                onChange={(e) => setClientFormData({ ...clientFormData, code: e.target.value.toUpperCase() })}
                placeholder="e.g. CLT-UPAVP"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Client / Principal Name *</Label>
              <Input
                value={clientFormData.name}
                onChange={(e) => setClientFormData({ ...clientFormData, name: e.target.value })}
                placeholder="e.g. Uttar Pradesh Awash Evam Vikash Parishad"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Office Address</Label>
              <Input
                value={clientFormData.address}
                onChange={(e) => setClientFormData({ ...clientFormData, address: e.target.value })}
                placeholder="e.g. Commercial Complex, Shivaji Chowk Rajendra Nagar"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">District * (Required in Client Details)</Label>
              <Input
                value={clientFormData.district}
                onChange={(e) => setClientFormData({ ...clientFormData, district: e.target.value })}
                placeholder="e.g. Bareilly, Lucknow, Gautam Buddha Nagar"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">State *</Label>
              <Input
                value={clientFormData.state}
                onChange={(e) => setClientFormData({ ...clientFormData, state: e.target.value })}
                placeholder="e.g. Uttar Pradesh"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">City & Pincode</Label>
              <div className="flex gap-2">
                <Input
                  value={clientFormData.city}
                  onChange={(e) => setClientFormData({ ...clientFormData, city: e.target.value })}
                  placeholder="City"
                />
                <Input
                  value={clientFormData.pincode}
                  onChange={(e) => setClientFormData({ ...clientFormData, pincode: e.target.value })}
                  placeholder="Pincode"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">GSTIN / GST Number</Label>
              <Input
                value={clientFormData.gst_number}
                onChange={(e) => setClientFormData({ ...clientFormData, gst_number: e.target.value.toUpperCase() })}
                placeholder="09AAACU9876F1Z3"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">PAN Number</Label>
              <Input
                value={clientFormData.pan_number}
                onChange={(e) => setClientFormData({ ...clientFormData, pan_number: e.target.value.toUpperCase() })}
                placeholder="AAACU9876F"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Contact Person</Label>
              <Input
                value={clientFormData.contact_person}
                onChange={(e) => setClientFormData({ ...clientFormData, contact_person: e.target.value })}
                placeholder="Key Account Person"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Mobile Number</Label>
              <Input
                value={clientFormData.mobile}
                onChange={(e) => setClientFormData({ ...clientFormData, mobile: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Official Email</Label>
              <Input
                type="email"
                value={clientFormData.email}
                onChange={(e) => setClientFormData({ ...clientFormData, email: e.target.value })}
                placeholder="contact@client.gov.in"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Contract Start Date *</Label>
              <Input
                type="date"
                value={clientFormData.contract_start_date}
                onChange={(e) => setClientFormData({ ...clientFormData, contract_start_date: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Contract End Date *</Label>
              <Input
                type="date"
                value={clientFormData.contract_end_date}
                onChange={(e) => setClientFormData({ ...clientFormData, contract_end_date: e.target.value })}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddClientOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                saveClientMutation.mutate(
                  editClient ? { ...clientFormData, id: editClient.id } : clientFormData
                )
              }
              disabled={saveClientMutation.isPending || !clientFormData.name || !clientFormData.district}
            >
              {saveClientMutation.isPending ? "Saving..." : editClient ? "Update Client" : "Save Client Master"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── ADD / EDIT PROJECT MODAL (Multi-Project Support) ───────────────── */}
      <Dialog open={isAddProjectOpen} onOpenChange={setIsAddProjectOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editProject ? "Edit Project Details" : "Add Project Under Client"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 py-4 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Parent Client *</Label>
              <select
                value={projectFormData.client_id}
                onChange={(e) => {
                  const selClient = clients.find((c) => c.id === e.target.value);
                  setProjectFormData({
                    ...projectFormData,
                    client_id: e.target.value,
                    district: selClient?.district || projectFormData.district,
                    state: selClient?.state || projectFormData.state,
                  });
                }}
                className="w-full h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
                required
              >
                <option value="">Select Client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code}) - {c.district}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Project Code *</Label>
              <Input
                value={projectFormData.code}
                onChange={(e) => setProjectFormData({ ...projectFormData, code: e.target.value })}
                placeholder="e.g. PRJ-UP-ROH04"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Project Name *</Label>
              <Input
                value={projectFormData.name}
                onChange={(e) => setProjectFormData({ ...projectFormData, name: e.target.value })}
                placeholder="e.g. Construction Block Rohilkhand-04"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">District</Label>
              <Input
                value={projectFormData.district}
                onChange={(e) => setProjectFormData({ ...projectFormData, district: e.target.value })}
                placeholder="e.g. Bareilly"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">State</Label>
              <Input
                value={projectFormData.state}
                onChange={(e) => setProjectFormData({ ...projectFormData, state: e.target.value })}
                placeholder="e.g. Uttar Pradesh"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Site / Job Location</Label>
              <Input
                value={projectFormData.site_location}
                onChange={(e) => setProjectFormData({ ...projectFormData, site_location: e.target.value })}
                placeholder="e.g. Second Floor, Commercial Complex, Shivaji Chowk Rajendra Nagar Barely"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Official Mail ID / Project Email</Label>
              <Input
                value={projectFormData.official_email}
                onChange={(e) => setProjectFormData({ ...projectFormData, official_email: e.target.value })}
                placeholder="e.g. cd-23 Bareilly <bareillycd@gmail.com>"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input
                type="date"
                value={projectFormData.start_date}
                onChange={(e) => setProjectFormData({ ...projectFormData, start_date: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">End Date</Label>
              <Input
                type="date"
                value={projectFormData.end_date}
                onChange={(e) => setProjectFormData({ ...projectFormData, end_date: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddProjectOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                saveProjectMutation.mutate(
                  editProject ? { ...projectFormData, id: editProject.id } : projectFormData
                )
              }
              disabled={saveProjectMutation.isPending || !projectFormData.name || !projectFormData.client_id}
            >
              {saveProjectMutation.isPending ? "Saving..." : editProject ? "Update Project" : "Add Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── VIEW CLIENT DETAILS & ASSOCIATED PROJECTS MODAL ───────────────── */}
      <Dialog open={!!viewClient} onOpenChange={() => setViewClient(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-blue-600" />
              <span>{viewClient?.name}</span>
            </DialogTitle>
          </DialogHeader>
          {viewClient && (
            <div className="space-y-4 text-xs">
              {/* Client Info Grid */}
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3.5 border border-slate-200">
                <div>
                  <span className="text-slate-400 font-medium">Client Code:</span>
                  <p className="font-semibold text-slate-800">{viewClient.code}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">District & State:</span>
                  <p className="font-semibold text-slate-800">
                    {viewClient.district || "—"}, {viewClient.state || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Office Address:</span>
                  <p className="text-slate-700">{viewClient.address || "—"}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Contract Period:</span>
                  <p className="text-emerald-700 font-medium">
                    {viewClient.contract_start_date || "—"} to {viewClient.contract_end_date || "Open"}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">GSTIN:</span>
                  <p className="font-mono text-slate-800">{viewClient.gst_number || "—"}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">PAN:</span>
                  <p className="font-mono text-slate-800">{viewClient.pan_number || "—"}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Contact:</span>
                  <p className="text-slate-800">
                    {viewClient.contact_person} ({viewClient.mobile || viewClient.email || "—"})
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Status:</span>
                  <div>
                    <StatusBadge status={viewClient.status} />
                  </div>
                </div>
              </div>

              {/* Projects Under This Client */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-slate-800 text-sm flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-indigo-600" />
                    Projects Allocated to this Client ({projects.filter((p) => p.client_id === viewClient.id).length})
                  </h4>
                  {canManage && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openAddProjectForClient(viewClient.id)}
                      className="h-7 text-xs"
                    >
                      + Add Project
                    </Button>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        <TableHead className="py-2 text-[11px]">Project Name</TableHead>
                        <TableHead className="py-2 text-[11px]">District & Location</TableHead>
                        <TableHead className="py-2 text-[11px]">Official Email</TableHead>
                        <TableHead className="py-2 text-[11px]">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {projects.filter((p) => p.client_id === viewClient.id).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-4 text-slate-400">
                            No projects currently added for this client.
                          </TableCell>
                        </TableRow>
                      ) : (
                        projects
                          .filter((p) => p.client_id === viewClient.id)
                          .map((prj) => (
                            <TableRow key={prj.id}>
                              <TableCell className="py-2">
                                <p className="font-semibold text-slate-800">{prj.name}</p>
                                <p className="text-[10px] text-slate-500 font-mono">{prj.code}</p>
                              </TableCell>
                              <TableCell className="py-2">
                                <p className="text-slate-700 font-medium">{prj.district || "—"}</p>
                                <p className="text-[10px] text-slate-500 line-clamp-1">{prj.site_location || "—"}</p>
                              </TableCell>
                              <TableCell className="py-2 text-[10px] font-mono text-slate-600">
                                {prj.official_email || "—"}
                              </TableCell>
                              <TableCell className="py-2">
                                <StatusBadge status={prj.status} />
                              </TableCell>
                            </TableRow>
                          ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewClient(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={!!confirmToggle}
        title={`${confirmToggle?.status === "active" ? "Activate" : "Deactivate"} Client`}
        description={`Are you sure you want to change the status of ${confirmToggle?.name} to ${confirmToggle?.status}?`}
        confirmText={confirmToggle?.status === "active" ? "Activate" : "Deactivate"}
        variant={confirmToggle?.status === "active" ? "default" : "destructive"}
        onConfirm={() => {
          if (confirmToggle) {
            toggleClientMutation.mutate({
              id: confirmToggle.id,
              newStatus: confirmToggle.status as any,
            });
          }
        }}
        onCancel={() => setConfirmToggle(null)}
      />

      {/* Bulk Import Client Dialog */}
      <BulkImportDialog
        open={isBulkImportOpen}
        onOpenChange={setIsBulkImportOpen}
        title="Bulk Import Principal Clients"
        description="Upload CSV with client details including District, Start Date, End Date, and GSTIN."
        columns={clientColumns}
        onImport={handleBulkImportClients}
      />

      {/* Bulk Import Projects Dialog */}
      <BulkImportDialog
        open={isBulkImportProjectsOpen}
        onOpenChange={setIsBulkImportProjectsOpen}
        title="Bulk Import Client Projects"
        description="Upload CSV with project details mapped to client code, location, district, and budget."
        columns={projectColumns}
        onImport={handleBulkImportProjects}
      />
    </div>
  );
}
