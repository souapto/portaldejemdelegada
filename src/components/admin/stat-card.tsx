import { Loader2, type LucideIcon } from "lucide-react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  loading?: boolean;
  icon: LucideIcon;
  hint?: string;
  accent?: "default" | "primary" | "success" | "warn";
  index?: number;
}

const accents: Record<NonNullable<StatCardProps["accent"]>, string> = {
  default: "bg-muted text-foreground",
  primary: "bg-primary/10 text-primary ring-1 ring-primary/15",
  success: "bg-success/10 text-success ring-1 ring-success/15",
  warn: "bg-warning/15 text-warning-foreground ring-1 ring-warning/20",
};

export function StatCard({
  label,
  value,
  loading,
  icon: Icon,
  hint,
  accent = "primary",
  index = 0,
}: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.04, ease: "easeOut" }}
    >
      <Card
        className={cn(
          "relative overflow-hidden p-5 transition-all duration-300",
          "border-border/60 bg-card",
          "hover:-translate-y-0.5 hover:shadow-admin-hover",
          "shadow-admin-card"
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{ background: "var(--gradient-primary)" }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {label}
            </div>
            <div className="mt-2 font-admin-display text-3xl font-bold tabular-nums leading-none tracking-tight sm:text-4xl">
              {loading ? (
                <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
              ) : (
                value
              )}
            </div>
            {hint ? (
              <div className="mt-2 truncate text-xs text-muted-foreground">
                {hint}
              </div>
            ) : null}
          </div>
          <div
            className={cn(
              "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
              accents[accent]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
