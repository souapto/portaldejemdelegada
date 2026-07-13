import { createFileRoute, Link } from "@tanstack/react-router";
import { FileStack, Search, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminDashboard,
});

function AdminDashboard() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Painel Administrativo</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Consulta de relatórios enviados pelas equipes.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: "Relatórios Recebidos",
            desc: "Ver todos os relatórios enviados pelos policiais.",
            icon: FileStack,
            to: "/admin/relatorios" as const,
          },
          {
            title: "Pesquisar",
            desc: "Buscar relatórios por data, unidade ou responsável.",
            icon: Search,
            to: "/admin/pesquisar" as const,
          },
          {
            title: "Usuários",
            desc: "Consultar policiais cadastrados no sistema.",
            icon: Users,
            to: "/admin/usuarios" as const,
          },
        ].map((c) => (
          <Card key={c.to}>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
                  <c.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">{c.title}</CardTitle>
                  <CardDescription className="text-xs">{c.desc}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm">
                <Link to={c.to}>Abrir</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
