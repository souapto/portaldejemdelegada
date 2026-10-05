import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Relatório de Serviço | Portal DEJEM e Delegada" },
      { name: "description", content: "Acesse o preenchimento do relatório de serviço pelo ID da escala." },
      { property: "og:title", content: "Relatório de Serviço | Portal DEJEM e Delegada" },
      { property: "og:description", content: "Acesse o preenchimento do relatório de serviço pelo ID da escala." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/novo-relatorio" });
  },
  component: () => null,
});
