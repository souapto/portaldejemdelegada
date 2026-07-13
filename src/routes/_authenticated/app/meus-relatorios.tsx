import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/meus-relatorios")({
  component: MeusRelatorios,
});

function MeusRelatorios() {
  return (
    <div className="max-w-5xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Meus Relatórios</CardTitle>
              <CardDescription>Histórico dos relatórios que você enviou.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            Nenhum relatório enviado. A listagem será habilitada na próxima fase.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
