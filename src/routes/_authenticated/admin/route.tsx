import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { BarChart3, CalendarClock, FileStack, FolderTree, Layers, LayoutDashboard, MapPin, Settings2, Tags, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell, type NavItem } from "@/components/portal-shell";

const items: NavItem[] = [
  { title: "Visão Geral", url: "/admin", icon: LayoutDashboard },
  { title: "Relatórios Recebidos", url: "/admin/relatorios", icon: FileStack },
  { title: "Escalas Importadas", url: "/admin/escalas", icon: CalendarClock },
  { title: "Grupos de Escalas", url: "/admin/escala-grupos", icon: FolderTree },
  { title: "Tipos de Serviço", url: "/admin/dejem-subtipos", icon: Tags },
  { title: "Locais de Emprego (CPP)", url: "/admin/cpp-locais", icon: MapPin },
  { title: "Documentos CPP", url: "/admin/cpp", icon: Layers },
  { title: "Estatísticas e Indicadores", url: "/admin/estatisticas", icon: BarChart3 },
  { title: "Administradores", url: "/admin/usuarios", icon: Users },
  { title: "Identidade da Unidade", url: "/admin/configuracoes", icon: Settings2 },
];


export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    const isAdmin = roles?.some((r) => r.role === "administrador");
    if (!isAdmin) throw redirect({ to: "/app" });
  },
  component: () => (
    <PortalShell items={items} groupLabel="Administração">
      <Outlet />
    </PortalShell>
  ),
});
