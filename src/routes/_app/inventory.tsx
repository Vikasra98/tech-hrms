import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Package,
  Plus,
  Search,
  Filter,
  Laptop,
  Smartphone,
  CreditCard,
  Shirt,
  Wrench,
  AlertCircle,
  Eye,
  Edit,
} from "lucide-react";
import { inventoryApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { exportToExcel } from "@/lib/excel-export";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { INR, INVENTORY_CATEGORIES } from "@/lib/constants";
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

export const Route = createFileRoute("/_app/inventory")({
  component: InventoryPage,
});

function InventoryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.role === "superadmin" || user?.role === "hr" || user?.role === "operator";

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);

  // Form State
  const initialForm = {
    item_code: "",
    item_name: "",
    category: "Laptop",
    serial_number: "",
    quantity: 1,
    cost: 0,
    condition: "good",
    status: "available",
  };
  const [formData, setFormData] = useState(initialForm);

  // Query inventory items
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["inventory-items-list"],
    queryFn: async () => {
      const res = await inventoryApi.getAll();
      return res?.data || [];
    },
  });

  // Save Mutation
  const saveMutation = useMutation({
    mutationFn: async (payload: typeof formData & { id?: string }) => {
      if (payload.id) {
        await inventoryApi.update(payload.id, payload);
      } else {
        await inventoryApi.create({
          ...payload,
          available_quantity: payload.quantity,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory-items-list"] });
      setIsAddOpen(false);
      setEditItem(null);
      setFormData(initialForm);
      toast.success(editItem ? "Inventory item updated" : "Inventory stock item created");
    },
    onError: (err: any) => {
      toast.error(err.message || "Failed to save inventory item");
    },
  });

  const getNextItemCode = (itemList: any[]) => {
    const numbers = itemList
      .map((item) => {
        const m = (item.item_code || "").match(/INV-(\d+)$/i) || (item.item_code || "").match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : null;
      })
      .filter((n): n is number => n !== null);

    let nextNum = 1;
    if (numbers.length > 0) {
      const max = Math.max(...numbers);
      if (max < 1000) {
        nextNum = max + 1;
      } else {
        nextNum = itemList.length + 1;
      }
    } else {
      nextNum = itemList.length + 1;
    }

    let candidate = `INV-${String(nextNum).padStart(3, "0")}`;
    while (itemList.some((i) => i.item_code?.toLowerCase() === candidate.toLowerCase())) {
      nextNum++;
      candidate = `INV-${String(nextNum).padStart(3, "0")}`;
    }
    return candidate;
  };

  const openNew = () => {
    setEditItem(null);
    setFormData({
      ...initialForm,
      item_code: getNextItemCode(items),
    });
    setIsAddOpen(true);
  };

  const openEdit = (item: any) => {
    setEditItem(item);
    setFormData({
      item_code: item.item_code || "",
      item_name: item.item_name || "",
      category: item.category || "Laptop",
      serial_number: item.serial_number || "",
      quantity: item.quantity || 1,
      cost: item.cost || 0,
      condition: item.condition || "good",
      status: item.status || "available",
    });
    setIsAddOpen(true);
  };

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case "laptop":
        return <Laptop className="h-4 w-4 text-blue-600" />;
      case "mobile":
      case "sim":
        return <Smartphone className="h-4 w-4 text-purple-600" />;
      case "uniform":
        return <Shirt className="h-4 w-4 text-amber-600" />;
      case "id card":
        return <CreditCard className="h-4 w-4 text-emerald-600" />;
      default:
        return <Package className="h-4 w-4 text-slate-500" />;
    }
  };

  const filteredItems = items.filter((item: any) => {
    const matchesSearch =
      (item.item_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.item_code || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.serial_number && item.serial_number.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const handleExportInventoryExcel = () => {
    exportToExcel(
      "Inventory_Assets",
      filteredItems.map((item: any, idx: number) => ({
        "S No.": idx + 1,
        "Item Code": item.item_code || "",
        "Item Name": item.item_name || "",
        Category: item.category || "",
        "Serial Number": item.serial_number || "",
        "Available Qty": item.available_quantity ?? 0,
        "Total Qty": item.total_quantity ?? 0,
        "Unit Cost": Number(item.unit_cost) || 0,
        Condition: item.condition || "",
        Status: item.status || "",
      })),
      "Inventory"
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory & Asset Management"
        description="Track physical assets, stock levels, equipment conditions, and custody assignments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportExcelButton onClick={handleExportInventoryExcel} />
            {canManage && (
              <Button onClick={openNew} size="sm">
                <Plus className="mr-1.5 h-4 w-4" /> Add Asset to Stock
              </Button>
            )}
          </div>
        }
      />

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search asset, serial number, code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground font-medium">Category:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-9 rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
          >
            <option value="all">All Categories</option>
            {INVENTORY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Items Table */}
      {isLoading ? (
        <LoadingState message="Loading assets..." />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No assets found"
          description="Register equipment in stock to assign them to vendor workforce members."
          action={
            canManage ? (
              <Button onClick={openNew} size="sm">
                Add First Asset
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/75">
                <TableHead className="font-semibold">Asset Code & Name</TableHead>
                <TableHead className="font-semibold">Category</TableHead>
                <TableHead className="font-semibold">Serial Number</TableHead>
                <TableHead className="font-semibold text-center">Available / Total</TableHead>
                <TableHead className="font-semibold text-right">Unit Cost</TableHead>
                <TableHead className="font-semibold">Condition</TableHead>
                <TableHead className="font-semibold">Status</TableHead>
                <TableHead className="text-right font-semibold">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((item: any) => (
                <TableRow key={item.id} className="hover:bg-slate-50/50">
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
                        {getCategoryIcon(item.category)}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">{item.item_name}</p>
                        <p className="text-xs font-mono text-slate-500">{item.item_code}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-700">{item.category}</span>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs font-mono text-slate-600">
                      {item.serial_number || "—"}
                    </span>
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs">
                    <span
                      className={`font-semibold ${
                        item.available_quantity > 0 ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {item.available_quantity}
                    </span>{" "}
                    / {item.quantity}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-slate-800">
                    {item.cost ? INR.format(item.cost) : "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={item.condition} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs"
                        onClick={() => openEdit(item)}
                      >
                        <Edit className="h-3.5 w-3.5 text-slate-500" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add / Edit Asset Modal */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Asset" : "Register Stock Item"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Asset Code *</Label>
              <Input
                value={formData.item_code}
                onChange={(e) => setFormData({ ...formData, item_code: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Asset Name *</Label>
              <Input
                placeholder="e.g. Dell Latitude 5420 Laptop"
                value={formData.item_name}
                onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Category *</Label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
              >
                {INVENTORY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Serial Number / Tag</Label>
              <Input
                placeholder="e.g. DL-5420-1122"
                value={formData.serial_number}
                onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Stock Quantity *</Label>
                <Input
                  type="number"
                  min="1"
                  value={formData.quantity}
                  onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Cost (INR)</Label>
                <Input
                  type="number"
                  value={formData.cost}
                  onChange={(e) => setFormData({ ...formData, cost: Number(e.target.value) })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Initial Condition</Label>
                <select
                  value={formData.condition}
                  onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
                >
                  <option value="good">Good / Functional</option>
                  <option value="needs_repair">Needs Repair</option>
                  <option value="damaged">Damaged</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-xs shadow-xs focus:outline-none"
                >
                  <option value="available">Available in Stock</option>
                  <option value="under_repair">Under Repair</option>
                  <option value="scrapped">Scrapped</option>
                </select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveMutation.mutate(editItem ? { ...formData, id: editItem.id } : formData)}
              disabled={saveMutation.isPending || !formData.item_name}
            >
              {saveMutation.isPending ? "Saving..." : editItem ? "Update Asset" : "Save to Stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
