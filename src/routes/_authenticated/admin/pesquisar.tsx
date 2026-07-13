import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
              <CardDescription>Busca avançada por relatórios.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
            Filtros de pesquisa serão habilitados na próxima fase.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
