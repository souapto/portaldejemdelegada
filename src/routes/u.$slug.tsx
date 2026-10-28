import { createFileRoute, redirect } from "@tanstack/react-router";
import { setUnidadeSlug } from "@/lib/unidade-slug";
import { getConfiguracaoUnidade } from "@/lib/unidade.functions";

export const Route = createFileRoute("/u/$slug")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Portal da unidade | Portal DEJEM e Delegada" },
    { name: "description", content: "Abra o preenchimento de relatórios vinculado à unidade escolhida." },
    { property: "og:title", content: "Portal da unidade | Portal DEJEM e Delegada" },
    { property: "og:description", content: "Abra o preenchimento de relatórios vinculado à unidade escolhida." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: async ({ params }) => {
    const unidade = await getConfiguracaoUnidade({ data: { slug: params.slug } });
    if (unidade) setUnidadeSlug(params.slug);
    throw redirect({ to: "/novo-relatorio", search: { u: params.slug } });
  },
  component: () => null,
});
