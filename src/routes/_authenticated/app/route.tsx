import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FilePlus2, FileText, LayoutDashboard } from "lucide-react";
import { PortalShell, type NavItem } from "@/components/portal-shell";

const items: NavItem[] = [
  { title: "Painel", url: "/app", icon: LayoutDashboard },
  { title: "Novo Relatório", url: "/app/novo-relatorio", icon: FilePlus2 },
  { title: "Meus Relatórios", url: "/app/meus-relatorios", icon: FileText },
];

export const Route = createFileRoute("/_authenticated/app")({
  component: () => (
    <PortalShell items={items} groupLabel="Área do Policial">
      <Outlet />
    </PortalShell>
  ),
});
