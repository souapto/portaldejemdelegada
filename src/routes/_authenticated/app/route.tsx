import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileText, FilePlus2, Home, QrCode } from "lucide-react";
import { PortalShell, type NavItem } from "@/components/portal-shell";

const items: NavItem[] = [
  { title: "Início", url: "/app", icon: Home },
  { title: "Novo relatório", url: "/novo-relatorio", icon: FilePlus2 },
  { title: "Meus relatórios", url: "/app/meus-relatorios", icon: FileText },
  { title: "Consultar por protocolo", url: "/app/consultar", icon: QrCode },
];

export const Route = createFileRoute("/_authenticated/app")({
  ssr: false,
  component: () => (
    <PortalShell items={items} groupLabel="Portal do usuário">
      <Outlet />
    </PortalShell>
  ),
});
