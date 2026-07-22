import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

export type QuickNavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  description: string;
  accent?: "default" | "navy" | "slate" | "steel";
};

interface AdminQuickNavProps {
  items: QuickNavItem[];
}

const accentStyles = {
  default: "bg-primary/10 text-primary group-hover:bg-primary/15",
  navy: "bg-[#1e3a5f]/10 text-[#1e3a5f] group-hover:bg-[#1e3a5f]/15",
  slate: "bg-[#3b6fa0]/10 text-[#3b6fa0] group-hover:bg-[#3b6fa0]/15",
  steel: "bg-[#4a5568]/10 text-[#4a5568] group-hover:bg-[#4a5568]/15",
};

export function AdminQuickNav({ items }: AdminQuickNavProps) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-2 px-1">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Atalhos de navegação
        </h2>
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
              <Card className="relative h-full overflow-hidden border-border/60 bg-card p-5 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-1 hover:border-primary/20 hover:shadow-[var(--shadow-elegant)]">
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="flex items-start justify-between">
                    <div
                      className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-colors ${
                        accentStyles[item.accent ?? "default"]
                      }`}
                    >
                      <item.icon className="h-6 w-6" />
                    </div>
                    <ArrowUpRight className="h-5 w-5 shrink-0 text-muted-foreground/50 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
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
