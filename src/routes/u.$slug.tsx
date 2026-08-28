import { createFileRoute, redirect } from "@tanstack/react-router";
import { setUnidadeSlug } from "@/lib/unidade-slug";

export const Route = createFileRoute("/u/$slug")({
  ssr: false,
  beforeLoad: ({ params }) => {
    setUnidadeSlug(params.slug);
    throw redirect({ to: "/novo-relatorio" });
  },
  component: () => null,
});
