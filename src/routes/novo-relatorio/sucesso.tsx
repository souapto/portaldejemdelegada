import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, ExternalLink, FilePlus2, QrCode, Wrench } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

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

function SucessoPage() {
  const { codigo, enviado_em, protocolo } = Route.useSearch();
  const dt = new Date(enviado_em);
  const data = dt.toLocaleDateString("pt-BR");
  const hora = dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="min-h-screen bg-muted/30 grid place-items-center px-4 py-10">
      <Card className="w-full max-w-md shadow-xl">
        <CardContent className="pt-8 pb-6 text-center space-y-5">
          <div className="mx-auto h-16 w-16 rounded-full bg-primary/10 grid place-items-center">
            <CheckCircle2 className="h-9 w-9 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Relatório enviado com sucesso</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Guarde o protocolo abaixo para referência.
            </p>
          </div>

          {protocolo ? (
            <div className="rounded-lg border-2 border-primary/40 bg-primary/5 p-4 text-left">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-primary font-semibold">
                <QrCode className="h-3.5 w-3.5" /> Protocolo Digital
              </div>
              <div className="font-mono text-xl font-bold text-primary break-all mt-1">
                {protocolo}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Este protocolo identifica o documento de forma única e é reconhecido
                pelo sistema de auditoria.
              </p>
            </div>
          ) : null}

          <div className="rounded-lg border bg-muted/30 p-4 space-y-3 text-left">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Código do Relatório
              </div>
              <div className="font-mono text-base font-semibold break-all">{codigo}</div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Data</div>
                <div className="font-medium">{data}</div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">
                  Hora de Envio
                </div>
                <div className="font-medium">{hora}</div>
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            O documento já foi registrado. A visualização do PDF está disponível apenas durante a confirmação do envio.
          </p>

          <Button asChild className="w-full">
            <Link to="/novo-relatorio">
              <FilePlus2 className="h-4 w-4 mr-2" /> Novo Relatório
            </Link>
          </Button>

          <div className="rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 p-4 text-left space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
              Recomendamos
            </div>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 rounded-lg bg-primary text-primary-foreground grid place-items-center">
                <Wrench className="h-5 w-5" />
              </div>
              <div className="min-w-0 text-lg font-bold">MIKE TOOLS</div>
            </div>
            <p className="text-sm text-muted-foreground">
              Ferramentas do PM em um só lugar: consulte suas escalas DEJEM e Delegada,
              veja o calendário de plantões, lembretes e atalhos para a intranet.
              Gratuito e sem anúncios.
            </p>
            <Button asChild variant="outline" className="w-full">
              <a href="https://miketools.top/" target="_blank" rel="noopener noreferrer">
                Conhecer o MIKE TOOLS <ExternalLink className="h-4 w-4 ml-2" />
              </a>
            </Button>
            <p className="text-[11px] text-muted-foreground">
              Projeto independente, sem vínculo oficial com a PMESP.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
