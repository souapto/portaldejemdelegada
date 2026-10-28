import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminQuickNav, type QuickNavItem } from "@/components/admin/admin-quick-nav";
import { adminNavGroupsCompletos, ADMIN_NAV_DESCRICOES } from "@/lib/admin-nav";
import { listarUnidades } from "@/lib/unidade.functions";
import type { NavItem } from "@/components/portal-shell";

export const Route = createFileRoute("/_authenticated/admin/config")({
  head: () => ({
    meta: [
      { title: "Configurações | Administração" },
      { name: "description", content: "Gerencie cadastros, contas e identidade visual do portal." },
      { property: "og:title", content: "Configurações | Administração" },
      { property: "og:description", content: "Gerencie cadastros, contas e identidade visual do portal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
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
    <div className="mx-auto w-full max-w-7xl space-y-8 font-admin-body">
      <AdminPageHeader
        secao="Sistema"
        icone={SlidersHorizontal}
        titulo="Configurações"
        descricao="Escolha o que deseja alterar. Cada opção explica onde a mudança aparecerá para o administrador ou para o policial."
      />

      <Button asChild variant="outline"><a href="/downloads/tutorial-administrativo.pdf" download="Tutorial-Painel-Administrativo.pdf"><Download className="size-4" />Baixar tutorial em PDF</a></Button>

      {grupos.map((grupo) => (
        <AdminQuickNav
          key={grupo.label}
          title={grupo.label === "Cadastros" ? "Opções exibidas nos formulários" : "Acessos e aparência do portal"}
          items={toQuickNav(grupo.items)}
        />
      ))}
    </div>
  );
}
