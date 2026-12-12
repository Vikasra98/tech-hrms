import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({ message = "Loading enterprise data...", className }: LoadingStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={cn(
        "flex min-h-[260px] flex-col items-center justify-center p-8 text-center",
        className
      )}
    >
      <div className="relative flex items-center justify-center">
        <span className="absolute h-12 w-12 rounded-full bg-blue-500/15 animate-ping" />
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200/80 shadow-xs">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        </div>
      </div>
      {message && (
        <p className="mt-4 text-xs font-medium text-slate-500 tracking-wide">
          {message}
        </p>
      )}
    </motion.div>
  );
}
