import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Package,
  Laptop,
  Smartphone,
  CreditCard,
  Shirt,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { inventoryApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_app/my-inventory")({
  component: MyInventoryPage,
});

function MyInventoryPage() {
  const { user } = useAuth();

  // Query own assigned equipment from Node.js backend
  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ["my-assigned-inventory", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const res = await inventoryApi.getMy();
      return res?.data || [];
    },
    enabled: !!user,
  });

  const handleExportMyInventoryExcel = () => {
    exportToExcel(
      "My_Assigned_Assets",
      assignments.map((item: any, idx: number) => ({
        "S No.": idx + 1,
        "Asset Name": item.inventory_items?.item_name || "",
        "Item Code": item.inventory_items?.item_code || "",
        Category: item.inventory_items?.category || "",
        "Serial / Tag": item.inventory_items?.serial_number || "",
        "Issue Date": item.issue_date || "",
        "Custody Status": item.status || "",
        Acknowledgement: item.acknowledgement || "Issued",
      })),
      "My Assets"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Assigned Assets & Equipment"
        description="Company hardware, communication SIMs, and uniforms currently issued to your custody."
        actions={<ExportExcelButton onClick={handleExportMyInventoryExcel} />}
      />

      {isLoading ? (
        <LoadingState message="Loading your assigned assets..." />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No equipment assigned"
          description="You currently do not have any company equipment or physical assets in your possession."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Asset Name</TableHead>
                <TableHead className="font-semibold">Category</TableHead>
                <TableHead className="font-semibold">Serial / Tag Number</TableHead>
                <TableHead className="font-semibold">Issue Date</TableHead>
                <TableHead className="font-semibold">Custody Status</TableHead>
                <TableHead className="text-right font-semibold">Acknowledgement</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.map((item: any) => (
                <TableRow key={item.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Package className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800 text-xs">
                          {item.inventory_items?.item_name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {item.inventory_items?.item_code}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-700">{item.inventory_items?.category}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-600">
                      {item.inventory_items?.serial_number || "—"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600">{item.issue_date}</span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <p className="text-xs text-slate-500 italic truncate max-w-xs ml-auto">
                      "{item.acknowledgement || "Issued"}"
                    </p>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
