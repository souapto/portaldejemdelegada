import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useCurrentProfile() {
  return useQuery({
    queryKey: ["current-profile"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return null;

      const [{ data: profile }, { data: roles }, { data: superAdminRow }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userData.user.id).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userData.user.id),
        supabase.from("super_admins").select("user_id").eq("user_id", userData.user.id).maybeSingle(),
      ]);

      return {
        user: userData.user,
        profile,
        isAdmin: roles?.some((r) => r.role === "administrador") ?? false,
        isSuperAdmin: !!superAdminRow,
      };
    },
  });
}
