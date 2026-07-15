import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import {
  listarEscalaGruposAdmin,
  criarEscalaGrupo,
  alternarEscalaGrupo,
  excluirEscalaGrupo,
} from "@/lib/escala-grupos.functions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/admin/escala-grupos")({
  component: AdminEscalaGruposPage,
});

type Row = { id: string; nome: string; ordem: number; ativo: boolean; criado_em?: string };

function AdminEscalaGruposPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listarEscalaGruposAdmin);
  const criarFn = useServerFn(criarEscalaGrupo);
  const alternarFn = useServerFn(alternarEscalaGrupo);
  const excluirFn = useServerFn(excluirEscalaGrupo);

  const [nome, setNome] = useState("");
  const [ordem, setOrdem] = useState<string>("50");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-escala-grupos"],
    queryFn: () => listFn({}),
    staleTime: 15_000,
  });
  const rows: Row[] = (data?.grupos ?? []) as Row[];

  const criarMut = useMutation({
    mutationFn: () =>
      criarFn({ data: { nome: nome.trim(), ordem: Number(ordem) || 50 } }),
    onSuccess: () => {
      toast.success("Grupo criado");
      setNome("");
      setOrdem("50");
      qc.invalidateQueries({ queryKey: ["admin-escala-grupos"] });
      qc.invalidateQueries({ queryKey: ["escala-grupos-ativos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alternarMut = useMutation({
    mutationFn: (v: { id: string; ativo: boolean }) => alternarFn({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-escala-grupos"] });
      qc.invalidateQueries({ queryKey: ["escala-grupos-ativos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const excluirMut = useMutation({
    mutationFn: (id: string) => excluirFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Grupo removido");
      qc.invalidateQueries({ queryKey: ["admin-escala-grupos"] });
      qc.invalidateQueries({ queryKey: ["escala-grupos-ativos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Grupos de Escalas</h1>
        <p className="text-sm text-muted-foreground">
          Organize os PDFs de escalas em pastas (ex.: FÓRUM, OPERAÇÕES, ESCOLAR 2ª CIA, ÉDEN,
          3ª CIA P, SALA DE OPERAÇÕES). No envio das escalas, o admin escolhe em qual grupo o
          arquivo será arquivado.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Adicionar novo grupo</CardTitle>
          <CardDescription>
            O nome é padronizado em MAIÚSCULAS. A ordem define a posição na lista (menor primeiro).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col sm:flex-row gap-2 items-start sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (!nome.trim()) return toast.error("Informe o nome do grupo");
              criarMut.mutate();
            }}
          >
            <div className="flex-1 w-full space-y-1.5">
              <label className="text-xs font-medium">Nome</label>
              <Input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: NOVO GRUPO"
                maxLength={80}
              />
            </div>
            <div className="w-full sm:w-28 space-y-1.5">
              <label className="text-xs font-medium">Ordem</label>
              <Input
                type="number"
                min={0}
                max={9999}
                value={ordem}
                onChange={(e) => setOrdem(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={criarMut.isPending}>
              {criarMut.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              Adicionar
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Grupos existentes</CardTitle>
          <CardDescription>
            Desative grupos que não devem mais aparecer no envio de escalas — as escalas já
            arquivadas nesse grupo permanecem inalteradas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="w-24">Ordem</TableHead>
                  <TableHead className="w-24">Ativo</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      Carregando…
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      Nenhum grupo cadastrado.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">
                        {r.nome}{" "}
                        {!r.ativo && (
                          <Badge variant="outline" className="ml-2 text-xs">
                            inativo
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{r.ordem}</TableCell>
                      <TableCell>
                        <Switch
                          checked={r.ativo}
                          onCheckedChange={(v) => alternarMut.mutate({ id: r.id, ativo: v })}
                          disabled={alternarMut.isPending}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() => {
                            if (confirm(`Excluir o grupo "${r.nome}"?`)) excluirMut.mutate(r.id);
                          }}
                          disabled={excluirMut.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
