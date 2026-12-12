import { useState, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Eye,
  FileCheck,
  XCircle,
} from "lucide-react";
import { documentsApi, employeesApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { DOCUMENT_TYPES } from "@/lib/constants";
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

export const Route = createFileRoute("/_app/my-documents")({
  component: MyDocumentsPage,
});

function MyDocumentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [docType, setDocType] = useState<string>(DOCUMENT_TYPES[0]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Query own employee profile
  const { data: employee } = useQuery({
    queryKey: ["my-employee-profile-docs", user?.id],
    queryFn: async () => {
      if (!user) return null;
      const res = await employeesApi.getAll();
      const list = res?.data || [];
      return list.find((e: any) => e.email === user?.email || e.id === user?.employeeId) || list[0] || null;
    },
    enabled: !!user,
  });

  // Query own documents
  const { data: documents = [], isLoading } = useQuery({
    queryKey: ["my-documents-list", employee?.id],
    queryFn: async () => {
      if (!employee?.id) return [];
      const res = await documentsApi.getAll({ employee_id: employee.id });
      return res?.data || [];
    },
    enabled: !!employee?.id,
  });

  // Upload own document
  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!employee?.id || !selectedFile) throw new Error("Please select a file from your system");
      await documentsApi.upload({
        employee_id: employee.id,
        document_type: docType,
        file_name: selectedFile.name,
        file_size: selectedFile.size,
        mime_type: selectedFile.type,
        verification_status: "pending",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-documents-list"] });
      setIsUploadOpen(false);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Document uploaded for HR review");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to upload document");
    },
  });

  const handleExportMyDocumentsExcel = () => {
    exportToExcel(
      "My_Documents",
      documents.map((doc: any, idx: number) => ({
        "S No.": idx + 1,
        "Document Type": doc.document_type || "",
        "File Name": doc.file_name || "",
        "Uploaded Date": doc.created_at ? format(new Date(doc.created_at), "dd MMM yyyy") : "",
        "Verification Status": doc.verification_status || "",
        Remarks: doc.remarks || "",
      })),
      "My Documents"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Documents & Proofs"
        description="Submit required identity verifications, certificates, and address proofs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportMyDocumentsExcel} />
            <Button size="sm" onClick={() => setIsUploadOpen(true)}>
              <Upload className="mr-1.5 h-4 w-4" /> Upload Document
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading your documents..." />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileCheck}
          title="No documents uploaded"
          description="Upload your Aadhaar, PAN, and address proof to complete employee onboarding."
          action={
            <Button size="sm" onClick={() => setIsUploadOpen(true)}>
              Upload First Document
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Document Type</TableHead>
                <TableHead className="font-semibold">File Name</TableHead>
                <TableHead className="font-semibold">Uploaded Date</TableHead>
                <TableHead className="font-semibold">HR Verification Status</TableHead>
                <TableHead className="text-right font-semibold">Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.map((doc: any) => (
                <TableRow key={doc.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <span className="font-semibold text-xs text-slate-800">{doc.document_type}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-600">{doc.file_name}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-500">
                      {format(new Date(doc.created_at), "dd MMM yyyy")}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={doc.verification_status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {doc.remarks ? (
                      <span className="text-xs text-rose-600 italic">"{doc.remarks}"</span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Document Type *</Label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Select File from System *</Label>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                onChange={handleFileChange}
              />
              {!selectedFile ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl cursor-pointer bg-slate-50/50 hover:bg-blue-50/20 transition-all text-center group"
                >
                  <div className="p-2.5 rounded-full bg-blue-100/60 text-blue-600 group-hover:scale-110 transition-transform mb-2">
                    <Upload className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-800">
                    Click to select file from system
                  </span>
                  <span className="text-[11px] text-slate-500 mt-0.5">
                    Supports PDF, PNG, JPG, JPEG, DOC, DOCX
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-xl border border-blue-200 bg-blue-50/40">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="p-2 rounded-lg bg-blue-600 text-white shrink-0">
                      <FileCheck className="h-5 w-5" />
                    </div>
                    <div className="overflow-hidden text-left">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs h-7 text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                    >
                      Change
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveFile}
                      className="text-xs h-7 text-rose-500 hover:text-rose-600 hover:bg-rose-100 p-1"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => uploadMutation.mutate()}
              disabled={uploadMutation.isPending || !selectedFile}
            >
              {uploadMutation.isPending ? "Uploading..." : "Submit to HR"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
