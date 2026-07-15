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
      className="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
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
            className={[
              "flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] font-medium transition-colors",
              active
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            <item.icon className={active ? "h-5 w-5" : "h-5 w-5 opacity-80"} />
            <span className="leading-none">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
