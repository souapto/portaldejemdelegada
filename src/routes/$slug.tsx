import { createFileRoute, redirect } from "@tanstack/react-router";
import { setUnidadeSlug } from "@/lib/unidade-slug";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";

// Link curto por unidade: /<slug> (ex.: /55i)
// Rotas estáticas (/auth, /bootstrap, /novo-relatorio...) têm prioridade sobre esta.
// O destino preserva o slug inclusive quando inválido, para bloquear o formulário.
export const Route = createFileRoute("/$slug")({
  beforeLoad: async ({ params }) => {
    const cfg = await getConfiguracaoUnidade({ data: { slug: params.slug } });
    if (cfg?.slug === params.slug) setUnidadeSlug(params.slug);
    throw redirect({ to: "/novo-relatorio", search: { u: params.slug } });
  },
  component: () => null,
});
