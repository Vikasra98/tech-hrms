import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ExportExcelButtonProps {
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function ExportExcelButton({
  onClick,
  label = "Export Excel",
  disabled = false,
  className,
}: ExportExcelButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "gap-1.5 h-8 text-xs font-medium border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300 cursor-pointer",
        className
      )}
    >
      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
      <span>{label}</span>
    </Button>
  );
}
