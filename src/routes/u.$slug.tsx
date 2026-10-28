import { createFileRoute, redirect } from "@tanstack/react-router";
import { setUnidadeSlug } from "@/lib/unidade-slug";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";

export const Route = createFileRoute("/u/$slug")({
  ssr: false,
  beforeLoad: async ({ params }) => {
    const unidade = await getConfiguracaoUnidade({ data: { slug: params.slug } });
    if (!unidade) throw redirect({ to: "/" });
    setUnidadeSlug(params.slug);
    throw redirect({ to: "/novo-relatorio", search: { u: params.slug } });
  },
  component: () => null,
});
