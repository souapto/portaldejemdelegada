import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FilePlus2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/novo-relatorio")({
  component: NovoRelatorio,
});

function NovoRelatorio() {
  return (
    <div className="max-w-3xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Novo Relatório</CardTitle>
              <CardDescription>
                Formulário eletrônico de relatório de serviço DJEM/Delegada.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            O formulário completo será disponibilizado na próxima fase.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
