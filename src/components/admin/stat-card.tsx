import { Loader2, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  loading?: boolean;
  icon: LucideIcon;
  hint?: string;
  accent?: "default" | "primary" | "success" | "warn";
}

const accents: Record<NonNullable<StatCardProps["accent"]>, string> = {
  default: "bg-muted text-foreground",
  primary: "bg-primary/10 text-primary",
  success: "bg-emerald-500/10 text-emerald-600",
  warn: "bg-amber-500/10 text-amber-600",
};

export function StatCard({ label, value, loading, icon: Icon, hint, accent = "primary" }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
            <div className="text-3xl font-bold mt-2 tabular-nums">
              {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : value}
            </div>
            {hint ? <div className="text-xs text-muted-foreground mt-1 truncate">{hint}</div> : null}
          </div>
          <div className={`h-11 w-11 rounded-xl grid place-items-center shrink-0 ${accents[accent]}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
