import { createFileRoute, redirect } from "@tanstack/react-router";
import { setUnidadeSlug } from "@/lib/unidade-slug";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";

// Link curto por unidade: /<slug> (ex.: /55i)
// Rotas estáticas (/auth, /bootstrap, /novo-relatorio...) têm prioridade sobre esta.
// O destino preserva o slug inclusive quando inválido, para bloquear o formulário.
export const Route = createFileRoute("/$slug")({
  head: () => ({ meta: [
    { title: "Acesso ao batalhão | Portal DEJEM e Delegada" },
    { name: "description", content: "Acesse o relatório de serviço no portal do seu batalhão." },
    { property: "og:title", content: "Acesso ao batalhão | Portal DEJEM e Delegada" },
    { property: "og:description", content: "Acesse o relatório de serviço no portal do seu batalhão." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: async ({ params }) => {
    const cfg = await getConfiguracaoUnidade({ data: { slug: params.slug } });
    if (cfg?.slug === params.slug) setUnidadeSlug(params.slug);
    throw redirect({ to: "/novo-relatorio", search: { u: params.slug } });
  },
  component: () => null,
});
