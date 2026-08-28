import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { SlidersHorizontal } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminQuickNav, type QuickNavItem } from "@/components/admin/admin-quick-nav";
import { adminNavGroupsCompletos, ADMIN_NAV_DESCRICOES } from "@/lib/admin-nav";
import { listarUnidades } from "@/lib/unidade.functions";
import type { NavItem } from "@/components/portal-shell";

export const Route = createFileRoute("/_authenticated/admin/config")({
  component: AdminConfigHub,
});

const ACENTOS = ["navy", "slate", "steel"] as const;

function toQuickNav(items: NavItem[]): QuickNavItem[] {
  return items.map((item, i) => ({
    title: item.title,
    url: item.url,
    icon: item.icon,
    description: ADMIN_NAV_DESCRICOES[item.url] ?? "",
    accent: ACENTOS[i % ACENTOS.length],
  }));
}

function AdminConfigHub() {
  const listarUnidadesFn = useServerFn(listarUnidades);
  const { data } = useQuery({
    queryKey: ["admin-unidades", "acesso"],
    queryFn: () => listarUnidadesFn({}),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const grupos = adminNavGroupsCompletos(!!data?.superAdmin).filter(
    (g) => g.label !== "Operação",
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8">
      <AdminPageHeader
        secao="Sistema"
        icone={SlidersHorizontal}
        titulo="Configurações"
        descricao="Tudo o que você configura uma vez e quase não mexe depois: cadastros usados nas telas de operação, contas de administrador e a identidade visual do portal."
      />

      {grupos.map((grupo) => (
        <AdminQuickNav
          key={grupo.label}
          title={grupo.label === "Cadastros" ? "Cadastros usados nas telas" : "Sistema e contas"}
          items={toQuickNav(grupo.items)}
        />
      ))}
    </div>
  );
}
