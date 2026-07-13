import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileStack } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/relatorios")({
  component: RelatoriosRecebidos,
});

function RelatoriosRecebidos() {
  return (
    <div className="max-w-6xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <FileStack className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Relatórios Recebidos</CardTitle>
              <CardDescription>Todos os relatórios enviados pelas equipes.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            A listagem será habilitada na próxima fase.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
