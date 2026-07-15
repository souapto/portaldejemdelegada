import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";
import type { NavItem } from "@/components/portal-shell";

interface BreadcrumbsProps {
  items: NavItem[];
  rootHref: string;
  rootLabel: string;
}

export function Breadcrumbs({ items, rootHref, rootLabel }: BreadcrumbsProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Match the deepest nav item whose url is a prefix of the current path
  const active = [...items]
    .sort((a, b) => b.url.length - a.url.length)
    .find((i) => pathname === i.url || pathname.startsWith(i.url + "/"));

  const isRoot = pathname === rootHref;

  return (
    <nav aria-label="Breadcrumbs" className="hidden items-center gap-1 text-xs text-muted-foreground md:flex">
      <Link
        to={rootHref}
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition hover:bg-muted hover:text-foreground"
      >
        <Home className="h-3 w-3" />
        <span>{rootLabel}</span>
      </Link>
      {!isRoot && active && active.url !== rootHref ? (
        <>
          <ChevronRight className="h-3 w-3 opacity-50" />
          <span className="font-medium text-foreground">{active.title}</span>
        </>
      ) : null}
    </nav>
  );
}
