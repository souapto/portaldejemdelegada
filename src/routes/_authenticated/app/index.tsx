import { createFileRoute, Link } from "@tanstack/react-router";
import { FilePlus2, FileText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCurrentProfile } from "@/hooks/use-current-profile";

export const Route = createFileRoute("/_authenticated/app/")({
  component: UserDashboard,
});

function UserDashboard() {
  const { data } = useCurrentProfile();
  const nome = data?.profile?.nome || "Policial";
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Bem-vindo, {nome}</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Utilize os atalhos abaixo para preencher um novo relatório ou consultar os já enviados.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Novo Relatório</CardTitle>
                <CardDescription>Preencher relatório de serviço DJEM/Delegada.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to="/app/novo-relatorio">Abrir formulário</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Meus Relatórios</CardTitle>
                <CardDescription>Consultar os relatórios que você enviou.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/app/meus-relatorios">Ver lista</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
