import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Briefcase,
  Users,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Calendar,
  Building2,
  UserPlus,
  ArrowRight,
  Clock,
  Sparkles,
  Upload,
} from "lucide-react";
import { recruitmentApi, clientsApi, employeesApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { BulkImportDialog, type ImportColumn } from "@/components/shared/BulkImportDialog";
import { INR } from "@/lib/constants";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/recruitment")({
  component: RecruitmentPage,
});

function RecruitmentPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSuperadmin = user?.role === "superadmin";
  const isHR = user?.role === "hr";
  const isOperator = user?.role === "operator";
  const canManage = isSuperadmin || isHR || isOperator;

  const [activeTab, setActiveTab] = useState("candidates");
  const [isAddJobOpen, setIsAddJobOpen] = useState(false);
  const [isAddCandidateOpen, setIsAddCandidateOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);

  // Job Opening Form
  const [jobForm, setJobForm] = useState({
    title: "",
    vendor_id: "",
    positions: 1,
    location: "Mumbai HQ",
    salary_min: 25000,
    salary_max: 40000,
    required_skills: "",
    description: "",
  });

  // Candidate Form
  const [candForm, setCandForm] = useState({
    job_opening_id: "",
    name: "",
    email: "",
    mobile: "",
    notes: "",
  });

  // Query vendors
  const { data: vendors = [] } = useQuery({
    queryKey: ["vendors-recruitment-list"],
    queryFn: async () => {
      try {
        const res = await clientsApi.getAll();
        const data = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        if (data && data.length > 0 && !jobForm.vendor_id) {
          setJobForm((f) => ({ ...f, vendor_id: data[0].id }));
        }
        return data;
      } catch (err) {
        console.warn("Failed to fetch vendors for recruitment:", err);
        return [];
      }
    },
    retry: 1,
  });

  // Query Job Openings
  const { data: openings = [], isLoading: openingsLoading } = useQuery({
    queryKey: ["job-openings-list"],
    queryFn: async () => {
      try {
        const res = await recruitmentApi.getJobs();
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch recruitment jobs:", err);
        return [];
      }
    },
    retry: 1,
  });

  // Query Candidates
  const { data: candidates = [], isLoading: candidatesLoading } = useQuery({
    queryKey: ["candidates-list"],
    queryFn: async () => {
      try {
        const res = await recruitmentApi.getCandidates();
        return Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      } catch (err) {
        console.warn("Failed to fetch recruitment candidates:", err);
        return [];
      }
    },
    retry: 1,
  });

  // Create Job Opening Mutation
  const createJobMutation = useMutation({
    mutationFn: async () => {
      if (!jobForm.title || !jobForm.vendor_id) {
        throw new Error("Job title and vendor selection are mandatory");
      }
      await recruitmentApi.createJob({
        ...jobForm,
        requested_by: user?.id,
        approval_status: isSuperadmin ? "approved" : "pending",
        publication_status: isSuperadmin ? "open" : "draft",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-openings-list"] });
      setIsAddJobOpen(false);
      toast.success(
        isSuperadmin
          ? "Job opening approved and published"
          : "Job opening submitted for Superadmin signoff"
      );
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to create job opening");
    },
  });

  // Superadmin Approve Opening
  const approveOpeningMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      await recruitmentApi.updateJobStatus(id, { approval_status: status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["job-openings-list"] });
      toast.success("Job opening status updated");
    },
    onError: (err: any) => {
      toast.error(err.message || "Action failed");
    },
  });

  // Add Candidate Mutation
  const addCandidateMutation = useMutation({
    mutationFn: async () => {
      if (!candForm.job_opening_id || !candForm.name) {
        throw new Error("Candidate name and job opening selection are required");
      }
      await recruitmentApi.createCandidate({
        ...candForm,
        status: "applied",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidates-list"] });
      queryClient.invalidateQueries({ queryKey: ["job-openings-list"] });
      setIsAddCandidateOpen(false);
      setCandForm({ job_opening_id: "", name: "", email: "", mobile: "", notes: "" });
      toast.success("Candidate added to hiring pipeline");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to add candidate");
    },
  });

  // Update Candidate Status Mutation
  const updateCandidateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await recruitmentApi.updateCandidateStatus(id, status);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidates-list"] });
      toast.success("Candidate stage updated");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to update candidate");
    },
  });

  // Convert Joined Candidate to Employee Record!
  const convertToEmployeeMutation = useMutation({
    mutationFn: async (cand: any) => {
      await recruitmentApi.convertToEmployee(cand.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["candidates-list"] });
      queryClient.invalidateQueries({ queryKey: ["employees-list"] });
      toast.success("Candidate converted into active employee record under vendor!");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to convert candidate");
    },
  });

  const candidateColumns: ImportColumn[] = [
    { key: "name", label: "Candidate Name", required: true, defaultValue: "Pooja Hegde" },
    { key: "email", label: "Email Address", required: true, defaultValue: "pooja.hegde@example.com" },
    { key: "mobile", label: "Mobile", defaultValue: "9820011223" },
    { key: "job_title", label: "Job Opening Title", required: true, defaultValue: openings[0]?.title || "Operations Supervisor & Facility Lead" },
    { key: "status", label: "Initial Stage (applied/shortlisted)", defaultValue: "applied" },
    { key: "source", label: "Source (manual/referral/portal)", defaultValue: "referral" },
    { key: "notes", label: "Screening Notes", defaultValue: "Experience in site management" },
  ];

  const handleBulkImportCandidates = async (validRows: Record<string, any>[]) => {
    // Map job titles to IDs
    const jobMap = new Map<string, string>();
    openings.forEach((j: any) => {
      jobMap.set(j.title.toLowerCase().trim(), j.id);
    });

    const fallbackJobId = openings[0]?.id;
    if (!fallbackJobId) {
      throw new Error("No job openings found. Please create a job opening first before importing candidates.");
    }

    const payload = validRows.map((r) => {
      const title = (r.job_title || "").toLowerCase().trim();
      const resolvedJobId = jobMap.get(title) || fallbackJobId;

      const validStatuses = [
        "applied",
        "shortlisted",
        "interview_scheduled",
        "selected",
        "offered",
        "joined",
        "rejected",
        "on_hold",
        "declined",
      ];
      const st = (r.status || "applied").toLowerCase().trim();
      const status = validStatuses.includes(st) ? st : "applied";

      return {
        job_opening_id: resolvedJobId,
        name: r.name?.trim(),
        email: r.email?.trim() || null,
        mobile: r.mobile?.trim() || null,
        status,
        source: r.source?.trim() || "manual",
        notes: r.notes?.trim() || "Bulk Candidate Import",
      };
    });

    for (const item of payload) {
      try {
        await recruitmentApi.createCandidate(item);
      } catch (e) {
        console.warn("Candidate import error", e);
      }
    }

    queryClient.invalidateQueries({ queryKey: ["candidates-list"] });
    queryClient.invalidateQueries({ queryKey: ["job-openings-list"] });
    return { count: payload.length };
  };

  const handleExportRecruitmentExcel = () => {
    if (activeTab === "candidates") {
      exportToExcel(
        "Candidates_Pipeline",
        candidates.map((cand: any, idx: number) => ({
          "S No.": idx + 1,
          "Candidate Name": cand.name || "",
          "Job Opening": cand.job_openings?.title || cand.job_opening?.title || "Requisition",
          Vendor:
            cand.job_openings?.vendors?.name ||
            cand.job_openings?.client?.name ||
            cand.job_opening?.vendors?.name ||
            cand.job_opening?.client?.name ||
            "Direct",
          Email: cand.email || "",
          Mobile: cand.mobile || "",
          Stage: cand.status || "",
          Notes: cand.notes || "",
        })),
        "Candidates"
      );
    } else {
      exportToExcel(
        "Job_Openings",
        openings.map((job: any, idx: number) => ({
          "S No.": idx + 1,
          Title: job.title || "",
          "Required Skills": job.required_skills || "General",
          Vendor: job.vendors?.name || job.client?.name || "Direct",
          Positions: job.positions || 0,
          Location: job.location || "",
          "Salary Min": Number(job.salary_min) || 0,
          "Salary Max": Number(job.salary_max) || 0,
          "Approval Status": job.approval_status || "",
        })),
        "Job Openings"
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruitment & Talent Acquisition"
        description="Job requisitions, management approvals, applicant tracking, and one-click employee onboarding."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton
              onClick={handleExportRecruitmentExcel}
              label={`Export ${activeTab === "candidates" ? "Candidates" : "Openings"} Excel`}
            />
            {canManage && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsBulkImportOpen(true)}
                  disabled={openings.length === 0}
                  className="gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5 text-blue-600" /> Bulk Import
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsAddCandidateOpen(true)}
                  disabled={openings.length === 0}
                >
                  <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Add Candidate
                </Button>
                <Button size="sm" onClick={() => setIsAddJobOpen(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> New Requisition
                </Button>
              </>
            )}
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-2 max-w-sm">
          <TabsTrigger value="candidates">Candidate Pipeline</TabsTrigger>
          <TabsTrigger value="openings">Job Openings ({openings.length})</TabsTrigger>
        </TabsList>

        {/* TAB 1: Candidates Pipeline */}
        <TabsContent value="candidates" className="space-y-4 pt-2">
          {candidatesLoading ? (
            <LoadingState message="Loading candidates..." />
          ) : candidates.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No candidates in pipeline"
              description="Add candidates to open job requisitions to begin screening."
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75">
                    <TableHead className="font-semibold">Candidate Name</TableHead>
                    <TableHead className="font-semibold">Job Opening</TableHead>
                    <TableHead className="font-semibold">Vendor</TableHead>
                    <TableHead className="font-semibold">Contact Info</TableHead>
                    <TableHead className="font-semibold">Pipeline Stage</TableHead>
                    <TableHead className="text-right font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {candidates.map((cand: any) => (
                    <TableRow key={cand.id} className="hover:bg-slate-50/50">
                      <TableCell>
                        <p className="font-semibold text-slate-800">{cand.name}</p>
                        {cand.notes && (
                          <p className="text-[11px] text-slate-500 italic truncate max-w-xs">
                            "{cand.notes}"
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-medium text-slate-800">
                          {cand.job_openings?.title || cand.job_opening?.title || "Requisition"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-600">
                          {cand.job_openings?.vendors?.name || cand.job_openings?.client?.name || cand.job_opening?.vendors?.name || cand.job_opening?.client?.name || "Direct"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-slate-700">{cand.email || "—"}</p>
                        <p className="text-[11px] text-slate-500">{cand.mobile || "—"}</p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={cand.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {cand.status === "applied" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() =>
                                updateCandidateStatusMutation.mutate({
                                  id: cand.id,
                                  status: "shortlisted",
                                })
                              }
                            >
                              Shortlist
                            </Button>
                          )}
                          {cand.status === "shortlisted" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() =>
                                updateCandidateStatusMutation.mutate({
                                  id: cand.id,
                                  status: "interview_scheduled",
                                })
                              }
                            >
                              Schedule
                            </Button>
                          )}
                          {cand.status === "interview_scheduled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-emerald-500 text-emerald-600"
                              onClick={() =>
                                updateCandidateStatusMutation.mutate({
                                  id: cand.id,
                                  status: "selected",
                                })
                              }
                            >
                              Select
                            </Button>
                          )}
                          {cand.status === "selected" && (
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                              onClick={() =>
                                updateCandidateStatusMutation.mutate({
                                  id: cand.id,
                                  status: "offered",
                                })
                              }
                            >
                              Extend Offer
                            </Button>
                          )}
                          {cand.status === "offered" && (
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => convertToEmployeeMutation.mutate(cand)}
                              disabled={convertToEmployeeMutation.isPending}
                            >
                              <Sparkles className="mr-1 h-3.5 w-3.5" /> Convert to Employee
                            </Button>
                          )}
                          {cand.status === "joined" && (
                            <span className="text-xs text-emerald-700 font-semibold">
                              Onboarded as Staff
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: Job Openings */}
        <TabsContent value="openings" className="space-y-4 pt-2">
          {openingsLoading ? (
            <LoadingState message="Loading job requisitions..." />
          ) : openings.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No open positions"
              description="Raise a job requisition to start sourcing talent."
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/75">
                    <TableHead className="font-semibold">Designation / Title</TableHead>
                    <TableHead className="font-semibold">Vendor</TableHead>
                    <TableHead className="font-semibold text-center">Positions</TableHead>
                    <TableHead className="font-semibold">Location</TableHead>
                    <TableHead className="font-semibold">Budget Range</TableHead>
                    <TableHead className="font-semibold">Approval</TableHead>
                    <TableHead className="text-right font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {openings.map((job: any) => (
                    <TableRow key={job.id} className="hover:bg-slate-50/50">
                      <TableCell>
                        <p className="font-semibold text-slate-800">{job.title}</p>
                        <p className="text-xs text-slate-500">{job.required_skills || "General"}</p>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-700">{job.vendors?.name || job.client?.name || "Direct"}</span>
                      </TableCell>
                      <TableCell className="text-center font-semibold text-xs text-slate-800">
                        {job.positions}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-slate-600">{job.location}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-mono text-slate-700">
                          {INR.format(job.salary_min || 0)} - {INR.format(job.salary_max || 0)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={job.approval_status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {isSuperadmin && job.approval_status === "pending" && (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                              onClick={() =>
                                approveOpeningMutation.mutate({ id: job.id, status: "approved" })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs border-rose-400 text-rose-600"
                              onClick={() =>
                                approveOpeningMutation.mutate({ id: job.id, status: "rejected" })
                              }
                            >
                              Reject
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

      {/* New Job Requisition Modal */}
      <Dialog open={isAddJobOpen} onOpenChange={setIsAddJobOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Raise Job Requisition</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Job Title / Designation *</Label>
              <Input
                placeholder="e.g. Electrical Technician"
                value={jobForm.title}
                onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Vendor Allocation *</Label>
              <select
                value={jobForm.vendor_id}
                onChange={(e) => setJobForm({ ...jobForm, vendor_id: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                {vendors.map((v: any) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Number of Positions</Label>
                <Input
                  type="number"
                  min="1"
                  value={jobForm.positions}
                  onChange={(e) => setJobForm({ ...jobForm, positions: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Location</Label>
                <Input
                  value={jobForm.location}
                  onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Salary Min (INR)</Label>
                <Input
                  type="number"
                  value={jobForm.salary_min}
                  onChange={(e) => setJobForm({ ...jobForm, salary_min: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Salary Max (INR)</Label>
                <Input
                  type="number"
                  value={jobForm.salary_max}
                  onChange={(e) => setJobForm({ ...jobForm, salary_max: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Key Skills</Label>
              <Input
                placeholder="e.g. DG Maintenance, 33kV License"
                value={jobForm.required_skills}
                onChange={(e) => setJobForm({ ...jobForm, required_skills: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddJobOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createJobMutation.mutate()}
              disabled={createJobMutation.isPending || !jobForm.title}
            >
              {createJobMutation.isPending ? "Submitting..." : "Submit Requisition"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Candidate Modal */}
      <Dialog open={isAddCandidateOpen} onOpenChange={setIsAddCandidateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Candidate to Pipeline</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Select Job Requisition *</Label>
              <select
                value={candForm.job_opening_id}
                onChange={(e) => setCandForm({ ...candForm, job_opening_id: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                <option value="">Choose opening...</option>
                {openings.map((op: any) => (
                  <option key={op.id} value={op.id}>
                    {op.title} ({op.vendors?.name})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Candidate Full Name *</Label>
              <Input
                placeholder="e.g. Ramesh Kulkarni"
                value={candForm.name}
                onChange={(e) => setCandForm({ ...candForm, name: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Email</Label>
                <Input
                  type="email"
                  value={candForm.email}
                  onChange={(e) => setCandForm({ ...candForm, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Mobile</Label>
                <Input
                  value={candForm.mobile}
                  onChange={(e) => setCandForm({ ...candForm, mobile: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Initial Screening Notes</Label>
              <Input
                placeholder="e.g. Relevant 4 years technician experience"
                value={candForm.notes}
                onChange={(e) => setCandForm({ ...candForm, notes: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddCandidateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => addCandidateMutation.mutate()}
              disabled={addCandidateMutation.isPending || !candForm.name || !candForm.job_opening_id}
            >
              {addCandidateMutation.isPending ? "Adding..." : "Add Candidate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Import Candidates Dialog */}
      <BulkImportDialog
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        title="Bulk Import Candidate Applications"
        description="Upload CSV roster to batch import applicants into the recruitment tracking pipeline."
        templateFileName="candidates_bulk_import_template.csv"
        columns={candidateColumns}
        sampleRows={[
          {
            name: "Pooja Hegde",
            email: "pooja.hegde@example.com",
            mobile: "9820011223",
            job_title: openings[0]?.title || "Operations Supervisor & Facility Lead",
            status: "applied",
            source: "referral",
            notes: "Experienced facility coordinator with 4 years experience",
          },
          {
            name: "Rajesh Kannan",
            email: "rajesh.kannan@example.com",
            mobile: "9840022334",
            job_title: openings[0]?.title || "Operations Supervisor & Facility Lead",
            status: "shortlisted",
            source: "portal",
            notes: "Solid background in multi-vendor manpower deployment",
          },
        ]}
        onImport={handleBulkImportCandidates}
      />
    </div>
  );
}
