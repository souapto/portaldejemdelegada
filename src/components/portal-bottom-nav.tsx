import { Link, useRouterState } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export type BottomNavItem = { title: string; url: string; icon: LucideIcon };

interface Props {
  items: BottomNavItem[];
}

export function PortalBottomNav({ items }: Props) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 items-stretch border-t border-border bg-card/95 shadow-[0_-4px_16px_-8px_var(--border-strong)] backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      aria-label="Navegação principal"
    >
      {items.map((item) => {
        const active =
          pathname === item.url || pathname.startsWith(item.url + "/");
        return (
          <Link
            key={item.url}
            to={item.url}
            aria-current={active ? "page" : undefined}
            className={[
              "relative flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs transition-colors",
              active
                ? "bg-primary/10 font-bold text-primary"
                : "font-semibold text-muted-foreground hover:bg-muted hover:text-foreground",
            ].join(" ")}
          >
            {active ? <span className="absolute inset-x-5 top-0 h-0.5 bg-primary" /> : null}
            <item.icon className={active ? "h-5 w-5" : "h-5 w-5 opacity-70"} />
            <span className="line-clamp-1 max-w-full text-center leading-tight">{item.title.replace(" Recebidos", "").replace(" Importadas", "")}</span>
          </Link>
        );
      })}
    </nav>
  );
}
