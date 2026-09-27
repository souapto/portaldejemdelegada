import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";
import { PortalShell } from "@/components/portal-shell";
import { AdminCommandPalette } from "@/components/admin/admin-command-palette";
import { adminNavGroups, adminNavGroupsCompletos, ADMIN_OPERACAO } from "@/lib/admin-nav";
import { getAdminStats } from "@/lib/admin.functions";
import { listarUnidades } from "@/lib/unidade.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    // Reutiliza a verificação de admin já feita no componente pai (_authenticated)
    // Evita chamadas redundantes ao Supabase Auth/Roles em cada navegação admin
    if (!context.isAdmin) {
      throw redirect({ to: "/app" });
    }
  },
  loader: async ({ context: { queryClient } }) => {
    // Pre-fetch das queries básicas do layout administrativo
    // Com 'preload: intent' no router, isso inicia ao passar o mouse no link
    void queryClient.prefetchQuery({
      queryKey: ["admin-unidades", "acesso"],
      queryFn: () => listarUnidades({}),
      staleTime: 5 * 60_000,
    });
    void queryClient.prefetchQuery({
      queryKey: ["admin-stats"],
      queryFn: () => getAdminStats(),
      staleTime: 30_000,
    });
  },
  component: AdminLayout,
});

function AdminLayout() {
  const listarUnidadesFn = useServerFn(listarUnidades);
  const statsFn = useServerFn(getAdminStats);

  const { data: unidadesData } = useQuery({
    queryKey: ["admin-unidades", "acesso"],
    queryFn: () => listarUnidadesFn({}),
    retry: false,
    staleTime: 5 * 60_000,
  });

  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => statsFn(),
    staleTime: 30_000,
  });

  const superAdmin = !!unidadesData?.superAdmin;
  
  // Memoriza cálculos do menu para evitar reprocessamento em cada render do layout
  const groups = useMemo(() => adminNavGroups(superAdmin), [superAdmin]);
  const gruposCompletos = useMemo(() => adminNavGroupsCompletos(superAdmin), [superAdmin]);
  const lookupItems = useMemo(() => [
    ...gruposCompletos.flatMap((g) => g.items),
    ...groups.flatMap((g) => g.items),
  ], [gruposCompletos, groups]);
  
  const sidebarItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const badges = useMemo(() => ({ 
    "/admin/relatorios": stats?.atencao?.naoBaixados ?? 0 
  }), [stats?.atencao?.naoBaixados]);

  return (
    <PortalShell
      items={sidebarItems}
      groups={groups}
      lookupItems={lookupItems}
      bottomNavItems={ADMIN_OPERACAO}
      badges={badges}
      groupLabel="Administração"
      headerExtra={<AdminCommandPalette groups={gruposCompletos} />}
    >
      <Outlet />
    </PortalShell>
  );
}
