import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Download, Eye, FilePlus2, Loader2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { getRelatorioPdfSignedUrl } from "@/lib/relatorio.functions";

const searchSchema = z.object({
  codigo: z.string(),
  enviado_em: z.string(),
});

export const Route = createFileRoute("/novo-relatorio/sucesso")({
  ssr: false,
  validateSearch: searchSchema,
  component: SucessoPage,
});

function SucessoPage() {
  const { codigo, enviado_em } = Route.useSearch();
  const dt = new Date(enviado_em);
  const data = dt.toLocaleDateString("pt-BR");
  const hora = dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getRelatorioPdfSignedUrl({ data: { codigo } })
      .then((r) => {
        if (!cancelled) setSignedUrl(r.signed_url);
      })
      .catch((e) => {
        toast.error(e instanceof Error ? e.message : "Falha ao carregar PDF");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [codigo]);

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
              Guarde o código abaixo para referência.
            </p>
          </div>
          <div className="rounded-lg border bg-primary/5 p-4 space-y-3 text-left">
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">
                Código do Relatório
              </div>
              <div className="font-mono text-lg font-bold text-primary break-all">{codigo}</div>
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

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              disabled={loading || !signedUrl}
              onClick={() => signedUrl && window.open(signedUrl, "_blank", "noopener")}
            >
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Eye className="h-4 w-4 mr-2" />}
              Visualizar
            </Button>
            <Button
              variant="outline"
              disabled={loading || !signedUrl}
              asChild={!!signedUrl}
            >
              {signedUrl ? (
                <a href={signedUrl} download={`${codigo}.pdf`}>
                  <Download className="h-4 w-4 mr-2" /> Baixar
                </a>
              ) : (
                <span>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Baixar
                </span>
              )}
            </Button>
          </div>

          <Button asChild className="w-full">
            <Link to="/novo-relatorio">
              <FilePlus2 className="h-4 w-4 mr-2" /> Novo Relatório
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
