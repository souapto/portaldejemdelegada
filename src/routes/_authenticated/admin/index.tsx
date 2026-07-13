import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { FileStack, Search, Users, TrendingUp, Loader2, Download } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listRelatoriosAdmin, getRelatorioPdfAdmin } from "@/lib/admin.functions";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminDashboard,
});

function fmtDate(v?: string | null) {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString("pt-BR");
  } catch {
    return v;
  }
}

function AdminDashboard() {
  const listFn = useServerFn(listRelatoriosAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-relatorios", "", "TODOS", "", ""],
    queryFn: () => listFn({ data: { search: "", tipo: "TODOS", dataInicio: "", dataFim: "", limit: 200 } }),
  });

  const openPdf = useMutation({
    mutationFn: (relatorioId: string) => pdfFn({ data: { relatorioId } }),
    onSuccess: (res) => window.open(res.signed_url, "_blank", "noopener,noreferrer"),
    onError: (e: Error) => toast.error(e.message || "Falha ao abrir PDF"),
  });

  const rows = data?.relatorios ?? [];
  const djem = rows.filter((r) => r.tipo_servico === "DJEM").length;
  const del = rows.filter((r) => r.tipo_servico === "DELEGADA").length;
  const totalEfetivo = rows.reduce((sum, r) => sum + (r.total_efetivo ?? 0), 0);
  const hoje = new Date().toISOString().split("T")[0];
  const hojeCount = rows.filter((r) => r.data_servico === hoje).length;
  const ultimos = rows.slice(0, 5);

  const cards = [
    {
      title: "Relatórios Recebidos",
      desc: "Ver todos os relatórios enviados.",
      icon: FileStack,
      to: "/admin/relatorios" as const,
    },
    {
      title: "Pesquisar",
      desc: "Buscar por data, unidade ou responsável.",
      icon: Search,
      to: "/admin/pesquisar" as const,
    },
    {
      title: "Usuários",
      desc: "Consultar policiais cadastrados.",
      icon: Users,
      to: "/admin/usuarios" as const,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Painel Administrativo</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Visão geral dos relatórios enviados pelas equipes.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Total" value={rows.length} loading={isLoading} icon={FileStack} />
        <Stat label="DJEM" value={djem} loading={isLoading} icon={TrendingUp} />
        <Stat label="Delegada" value={del} loading={isLoading} icon={TrendingUp} />
        <Stat label="Efetivo empregado" value={totalEfetivo} loading={isLoading} icon={Users} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((c) => (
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

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Últimos relatórios recebidos</CardTitle>
            <CardDescription>
              {hojeCount > 0 ? `${hojeCount} relatório(s) de hoje.` : "Nenhum relatório de hoje."}
            </CardDescription>
          </div>
          <Button asChild size="sm" variant="ghost">
            <Link to="/admin/relatorios">Ver todos</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-6 text-center text-muted-foreground text-sm">
              <Loader2 className="inline h-4 w-4 animate-spin mr-2" />
              Carregando…
            </div>
          ) : ultimos.length === 0 ? (
            <div className="py-6 text-center text-muted-foreground text-sm">
              Nenhum relatório recebido ainda.
            </div>
          ) : (
            <ul className="divide-y">
              {ultimos.map((r) => (
                <li key={r.id} className="py-3 flex items-center gap-3">
                  <Badge variant={r.tipo_servico === "DJEM" ? "default" : "secondary"}>
                    {r.tipo_servico}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      <span className="font-mono text-xs mr-2">{r.codigo_relatorio}</span>
                      {r.opm}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {r.chefe_escala_posto} {r.chefe_escala_nome} • Enviado {fmtDate(r.enviado_em)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openPdf.mutate(r.id)}
                    disabled={openPdf.isPending && openPdf.variables === r.id}
                  >
                    {openPdf.isPending && openPdf.variables === r.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span className="ml-1 hidden md:inline">PDF</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  loading,
  icon: Icon,
}: {
  label: string;
  value: number;
  loading: boolean;
  icon: typeof FileStack;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase text-muted-foreground">{label}</div>
            <div className="text-2xl font-bold mt-1">
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : value}
            </div>
          </div>
          <Icon className="h-8 w-8 text-primary/40" />
        </div>
      </CardContent>
    </Card>
  );
}
