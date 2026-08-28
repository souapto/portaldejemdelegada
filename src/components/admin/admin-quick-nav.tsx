import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type QuickNavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  description: string;
  accent?: "default" | "navy" | "slate" | "steel";
};

interface AdminQuickNavProps {
  items: QuickNavItem[];
  /** Título da seção de atalhos. */
  title?: string;
}

const accentStyles = {
  default: "bg-primary/10 text-primary",
  navy: "bg-slate-700/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300",
  slate: "bg-slate-500/10 text-slate-600 dark:bg-slate-400/15 dark:text-slate-300",
  steel: "bg-slate-400/12 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
};

export function AdminQuickNav({ items, title = "Atalhos de navegação" }: AdminQuickNavProps) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2 px-1">
        <h2 className="admin-section-title">{title}</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item, index) => (
          <motion.div
            key={item.url}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
          >
            <Link to={item.url} className="group block h-full">
              <Card
                className={cn(
                  "relative h-full overflow-hidden p-5 transition-all duration-300",
                  "border-border/60 bg-card",
                  "hover:-translate-y-1 hover:border-primary/20 hover:shadow-admin-hover",
                  "shadow-admin-card"
                )}
              >
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="flex items-start justify-between">
                    <div
                      className={cn(
                        "grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-colors",
                        accentStyles[item.accent ?? "default"]
                      )}
                    >
                      <item.icon className="h-6 w-6" />
                    </div>
                    <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground/50 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                  <div>
                    <h3 className="font-admin-display text-lg font-semibold tracking-tight text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
