import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { currentProfileQueryOptions } from "@/lib/current-profile-query";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const currentProfile = await context.queryClient.ensureQueryData(currentProfileQueryOptions);
    if (!currentProfile?.user) throw redirect({ to: "/auth" });

    return {
      user: currentProfile.user,
      isAdmin: currentProfile.isAdmin,
      isSuperAdmin: currentProfile.isSuperAdmin,
    };
  },
  component: () => <Outlet />,
});
