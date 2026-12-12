import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FilePlus2,
  ShieldCheck,
} from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import mikeToolsLogo from "@/assets/miketools-logo.webp.asset.json";

const searchSchema = z.object({
  // Códigos de relatório são numéricos: ao abrir a tela por URL, o navegador
  // entrega o valor como número, então ele precisa virar texto.
  codigo: z.coerce.string(),
  enviado_em: z.coerce.string(),
  protocolo: z.coerce.string().optional(),
});

export const Route = createFileRoute("/novo-relatorio/sucesso")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Relatório Enviado | Portal DEJEM e Delegada" },
      { name: "description", content: "Confirmação e protocolo do relatório de serviço enviado." },
      { property: "og:title", content: "Relatório Enviado | Portal DEJEM e Delegada" },
      { property: "og:description", content: "Confirmação e protocolo do relatório de serviço enviado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: searchSchema,
  component: SucessoPage,
});

const recursosMikeTools = [
  "Escalas DEJEM e Delegada",
  "Calendário de plantões",
  "Atalhos para a intranet",
];

function SucessoPage() {
  const { codigo, enviado_em, protocolo } = Route.useSearch();
  const dt = new Date(enviado_em);
  const data = dt.toLocaleDateString("pt-BR");
  const hora = dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    // `my-auto` centraliza o conteúdo quando ele cabe na tela (o cartão do
    // MIKE TOOLS fica no meio, sem rolar) e deixa rolar normalmente quando não cabe.
    <main className="gradient-subtle flex min-h-dvh flex-col px-4 py-5 sm:px-6 sm:py-8">
      <div className="my-auto mx-auto w-full max-w-lg space-y-3">
        <Card className="overflow-hidden rounded-3xl border-border-strong shadow-elevated">
          <div className="bg-success px-5 py-3.5 text-center text-success-foreground sm:px-8 sm:py-5">
            <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-full bg-success-foreground shadow-elevated ring-4 ring-success-foreground/25">
              <CheckCircle2 className="h-6 w-6 text-success" strokeWidth={2.5} />
            </div>
            <div className="mb-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-success-foreground/85">
              Envio concluído
            </div>
            <h1 className="text-lg font-extrabold leading-tight sm:text-2xl">
              Relatório enviado com sucesso!
            </h1>
            <p className="mt-0.5 text-[13px] font-medium text-success-foreground/90 sm:text-sm">
              Seu documento já foi registrado no sistema.
            </p>
          </div>

          <CardContent className="p-4 sm:p-5">
            <section
              aria-label="Resumo do envio"
              className="rounded-2xl border-2 border-success/30 bg-success/5 px-4 py-2.5"
            >
              {protocolo ? (
                <>
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-success">
                    <ShieldCheck className="h-3.5 w-3.5" /> Guarde este protocolo
                  </div>
                  <div className="mt-0.5 break-all font-mono text-base font-extrabold tracking-tight text-foreground sm:text-lg">
                    {protocolo}
                  </div>
                </>
              ) : null}
              <div
                className={
                  protocolo
                    ? "mt-2 border-t border-success/25 pt-2"
                    : undefined
                }
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Código do relatório
                  </span>
                  <span className="break-all font-mono text-sm font-bold">{codigo}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-0.5 text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="font-semibold">{data}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="font-semibold">{hora}</span>
                  </span>
                </div>
              </div>
            </section>
          </CardContent>
        </Card>

        <section
          aria-labelledby="mike-tools-titulo"
          className="rounded-3xl border-2 border-primary/25 bg-card p-3.5 text-left shadow-elevated sm:p-5"
        >
          <div className="flex items-center gap-3">
            <img
              src={mikeToolsLogo.url}
              alt="MIKE TOOLS"
              className="h-12 w-12 shrink-0 rounded-xl border border-border-strong object-cover shadow-card ring-2 ring-primary/15 sm:h-14 sm:w-14"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Recomendamos
              </div>
              <h2
                id="mike-tools-titulo"
                className="text-lg font-extrabold leading-tight tracking-tight sm:text-xl"
              >
                MIKE TOOLS
              </h2>
              <p className="text-[13px] font-medium text-muted-foreground">
                Ferramentas do PM em um só lugar.
              </p>
            </div>
          </div>

          <ul className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium">
            {recursosMikeTools.map((recurso) => (
              <li key={recurso} className="flex items-center gap-1.5">
                <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-success/15 text-success">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {recurso}
              </li>
            ))}
            <li className="rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-bold text-success">
              Gratuito e sem anúncios
            </li>
          </ul>

          <Button asChild className="mt-2.5 h-11 w-full text-base font-bold shadow-card">
            <a href="https://miketools.top/" target="_blank" rel="noopener noreferrer">
              Conhecer o MIKE TOOLS <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>

          <p className="mt-1.5 text-center text-[11px] leading-relaxed text-muted-foreground">
            Projeto independente, sem vínculo oficial com a PMESP.
          </p>
        </section>

        <Button asChild size="lg" className="h-12 w-full text-base font-bold">
          <Link to="/novo-relatorio">
            <FilePlus2 className="mr-2 h-5 w-5" /> Enviar novo relatório
          </Link>
        </Button>

        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          A visualização do PDF está disponível apenas durante a confirmação do envio.
        </p>
      </div>
    </main>
  );
}
