import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell } from "@/components/portal-shell";
import { AdminCommandPalette } from "@/components/admin/admin-command-palette";
import { adminNavGroups, adminNavGroupsCompletos, ADMIN_OPERACAO } from "@/lib/admin-nav";
import { getAdminStats } from "@/lib/admin.functions";
import { listarUnidades } from "@/lib/unidade.functions";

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
  const groups = adminNavGroups(superAdmin);
  const gruposCompletos = adminNavGroupsCompletos(superAdmin);
  const badges = { "/admin/relatorios": stats?.atencao?.naoBaixados ?? 0 };

  return (
    <PortalShell
      items={groups.flatMap((g) => g.items)}
      groups={groups}
      lookupItems={[
        ...gruposCompletos.flatMap((g) => g.items),
        ...groups.flatMap((g) => g.items),
      ]}
      bottomNavItems={ADMIN_OPERACAO}
      badges={badges}
      groupLabel="Administração"
      headerExtra={<AdminCommandPalette groups={gruposCompletos} />}
    >
      <Outlet />
    </PortalShell>
  );
}
