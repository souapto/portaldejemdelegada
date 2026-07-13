import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/pesquisar")({
  component: Pesquisar,
});

function Pesquisar() {
  return (
    <div className="max-w-6xl mx-auto">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Pesquisar</CardTitle>
              <CardDescription>
                Os filtros de código, OPM, tipo e período estão disponíveis diretamente na página de Relatórios Recebidos.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to="/admin/relatorios">Ir para Relatórios Recebidos</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
