import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FilePlus2,
  FileText,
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
  "Calendário de plantões e lembretes",
  "Atalhos para a intranet",
];

function SucessoPage() {
  const { codigo, enviado_em, protocolo } = Route.useSearch();
  const dt = new Date(enviado_em);
  const data = dt.toLocaleDateString("pt-BR");
  const hora = dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <main className="min-h-screen gradient-subtle px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <Card className="overflow-hidden rounded-3xl border-border-strong shadow-elevated">
          <div className="bg-success px-6 py-7 text-center text-success-foreground sm:px-8">
            <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full bg-success-foreground shadow-elevated ring-4 ring-success-foreground/25">
              <CheckCircle2 className="h-11 w-11 text-success" strokeWidth={2.5} />
            </div>
            <div className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-success-foreground/85">
              Envio concluído
            </div>
            <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">
              Relatório enviado com sucesso!
            </h1>
            <p className="mt-2 text-sm font-medium text-success-foreground/90">
              Seu documento já foi registrado no sistema.
            </p>
          </div>

          <CardContent className="space-y-5 p-5 sm:p-6">
            {protocolo ? (
              <section className="rounded-2xl border-2 border-success/30 bg-success/5 p-4 text-left">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-success">
                  <ShieldCheck className="h-4 w-4" /> Guarde este protocolo
                </div>
                <div className="mt-2 break-all font-mono text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
                  {protocolo}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Ele identifica seu documento de forma única e pode ser usado em consultas.
                </p>
              </section>
            ) : null}

            <section aria-label="Resumo do envio" className="rounded-2xl border bg-muted/40 p-4">
              <div className="flex items-center gap-3 border-b pb-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Código do relatório
                  </div>
                  <div className="break-all font-mono text-lg font-bold">{codigo}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-3">
                <div className="flex items-center gap-2.5">
                  <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Data
                    </div>
                    <div className="text-sm font-semibold">{data}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock3 className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Hora de envio
                    </div>
                    <div className="text-sm font-semibold">{hora}</div>
                  </div>
                </div>
              </div>
            </section>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              A visualização do PDF está disponível apenas durante a confirmação do envio.
            </p>

            <Button asChild size="lg" className="h-12 w-full text-base font-bold">
              <Link to="/novo-relatorio">
                <FilePlus2 className="mr-2 h-5 w-5" /> Enviar novo relatório
              </Link>
            </Button>
          </CardContent>
        </Card>

        <section aria-labelledby="mike-tools-titulo" className="rounded-3xl border-2 border-primary/25 bg-card p-5 text-left shadow-elevated sm:p-6">
          <div className="flex items-center gap-4">
            <img
              src={mikeToolsLogo.url}
              alt="MIKE TOOLS"
              className="h-20 w-20 shrink-0 rounded-2xl border border-border-strong object-cover shadow-elevated ring-2 ring-primary/15"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Recomendamos
              </div>
              <h2 id="mike-tools-titulo" className="mt-1 text-2xl font-extrabold tracking-tight">
                MIKE TOOLS
              </h2>
              <p className="mt-1 text-sm font-medium text-muted-foreground">
                Ferramentas do PM em um só lugar.
              </p>
            </div>
          </div>

          <ul className="mt-5 space-y-2.5">
            {recursosMikeTools.map((recurso) => (
              <li key={recurso} className="flex items-center gap-2.5 text-sm font-medium">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success/15 text-success">
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                {recurso}
              </li>
            ))}
          </ul>

          <div className="mt-4 inline-flex rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success">
            Gratuito e sem anúncios
          </div>

          <Button asChild size="lg" className="mt-5 h-12 w-full text-base font-bold shadow-card">
            <a href="https://miketools.top/" target="_blank" rel="noopener noreferrer">
              Conhecer o MIKE TOOLS <ExternalLink className="ml-2 h-5 w-5" />
            </a>
          </Button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-muted-foreground">
            Projeto independente, sem vínculo oficial com a PMESP.
          </p>
        </section>
      </div>
    </main>
  );
}
