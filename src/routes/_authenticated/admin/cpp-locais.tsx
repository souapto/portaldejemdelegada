import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  adminListarCppLocais,
  adminCriarCppLocal,
  adminAtualizarCppLocal,
  adminExcluirCppLocal,
} from "@/lib/cpp-locais.functions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { EditListItemDialog, type EditableListItem } from "@/components/admin/edit-list-item-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/admin/cpp-locais")({
  head: () => ({
    meta: [
      { title: "Locais de Emprego | Painel Administrativo" },
      { name: "description", content: "Gerencie os locais de emprego DEJEM e Delegada da unidade." },
      { property: "og:title", content: "Locais de Emprego | Painel Administrativo" },
      { property: "og:description", content: "Gerencie os locais de emprego DEJEM e Delegada da unidade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminCppLocaisPage,
});

type Row = {
  id: string;
  grupo: "DEJEM" | "DELEGADA";
  nome: string;
  ordem: number;
  ativo: boolean;
};

function AdminCppLocaisPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminListarCppLocais);
  const criarFn = useServerFn(adminCriarCppLocal);
  const atualizarFn = useServerFn(adminAtualizarCppLocal);
  const excluirFn = useServerFn(adminExcluirCppLocal);

  const [grupo, setGrupo] = useState<"DEJEM" | "DELEGADA">("DEJEM");
  const [nome, setNome] = useState("");
  const [ordem, setOrdem] = useState<string>("50");
  const [editando, setEditando] = useState<EditableListItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-cpp-locais"],
    queryFn: () => listFn({}),
    staleTime: 15_000,
  });
  const rows: Row[] = (data?.itens ?? []) as Row[];

  const dejem = useMemo(() => rows.filter((r) => r.grupo === "DEJEM"), [rows]);
  const delegada = useMemo(() => rows.filter((r) => r.grupo === "DELEGADA"), [rows]);

  const criarMut = useMutation({
    mutationFn: () =>
      criarFn({
        data: {
          grupo,
          nome: nome.trim(),
          ordem: Number(ordem) || 0,
          ativo: true,
        },
      }),
    onSuccess: () => {
      toast.success("Local adicionado");
      setNome("");
      setOrdem("50");
      qc.invalidateQueries({ queryKey: ["admin-cpp-locais"] });
      qc.invalidateQueries({ queryKey: ["cpp-publico"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alternarMut = useMutation({
    mutationFn: (v: { id: string; ativo: boolean }) =>
      atualizarFn({ data: { id: v.id, ativo: v.ativo } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-cpp-locais"] });
      qc.invalidateQueries({ queryKey: ["cpp-publico"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const editarMut = useMutation({
    mutationFn: (values: EditableListItem) =>
      atualizarFn({ data: { id: values.id, nome: values.nome, ordem: values.ordem } }),
    onSuccess: () => {
      toast.success("Local atualizado");
      setEditando(null);
      qc.invalidateQueries({ queryKey: ["admin-cpp-locais"] });
      qc.invalidateQueries({ queryKey: ["cpp-publico"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const excluirMut = useMutation({
    mutationFn: (id: string) => excluirFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Local removido");
      qc.invalidateQueries({ queryKey: ["admin-cpp-locais"] });
      qc.invalidateQueries({ queryKey: ["cpp-publico"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const renderTabela = (titulo: string, lista: Row[]) => (
    <Card className="admin-card shadow-admin-card border-border/60">
      <CardHeader>
        <CardTitle className="font-admin-display text-base">{titulo}</CardTitle>
        <CardDescription>
          Locais visíveis no campo <strong>Local de Emprego</strong> quando o tipo de serviço
          é {titulo.includes("DEJEM") ? "DEJEM" : "DELEGADA"}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-xl border border-border/60 overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead className="w-24">Ordem</TableHead>
                <TableHead className="w-24">Ativo</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lista.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                    Nenhum local cadastrado.
                  </TableCell>
                </TableRow>
              ) : (
                lista.map((r) => (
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
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          title={`Editar ${r.nome}`}
                          aria-label={`Editar ${r.nome}`}
                          onClick={() => setEditando({ id: r.id, nome: r.nome, ordem: r.ordem })}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive"
                          title={`Excluir ${r.nome}`}
                          aria-label={`Excluir ${r.nome}`}
                          onClick={() => {
                            if (confirm(`Excluir "${r.nome}"?`)) excluirMut.mutate(r.id);
                          }}
                          disabled={excluirMut.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="border-b border-border/60 pb-5 font-admin-body">
        <p className="admin-section-title">CPP</p>
        <h1 className="mt-1 font-admin-display text-2xl font-bold tracking-tight sm:text-3xl">
          Locais para as Equipes (CPP)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Aqui ficam as opções que o usuário escolhe no campo <strong>Local de Emprego</strong>
          de cada equipe, na Etapa 6. Novos Documentos CPP entram nesta lista automaticamente;
          você também pode adicionar opções manuais, alterar a ordem ou desativá-las.
        </p>
      </div>

      <Card className="admin-card shadow-admin-card border-border/60">
        <CardHeader>
          <CardTitle className="font-admin-display text-base">Adicionar novo local</CardTitle>
          <CardDescription>
            Use esta área somente para criar uma opção sem documento PDF. Escolha o grupo,
            o nome e a ordem em que ela aparecerá para o usuário.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col sm:flex-row gap-2 items-start sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (!nome.trim()) return toast.error("Informe o nome do local");
              criarMut.mutate();
            }}
          >
            <div className="w-full sm:w-40 space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Grupo</label>
              <Select value={grupo} onValueChange={(v) => setGrupo(v as "DEJEM" | "DELEGADA")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DEJEM">DEJEM</SelectItem>
                  <SelectItem value="DELEGADA">DELEGADA</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 w-full space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Nome</label>
              <Input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: CPP-11, CPP EDEN, MERCADO MUNICIPAL"
                maxLength={120}
              />
            </div>
            <div className="w-full sm:w-28 space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Ordem</label>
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

      {isLoading ? (
        <div className="py-8 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin mr-2" /> Carregando…
        </div>
      ) : (
        <>
          {renderTabela("Locais DEJEM", dejem)}
          {renderTabela("Locais DELEGADA", delegada)}
        </>
      )}

      <EditListItemDialog
        item={editando}
        title="Editar local de emprego"
        description="Altere o nome e a posição deste local na lista."
        nameLabel="Nome do local"
        saving={editarMut.isPending}
        onClose={() => setEditando(null)}
        onSave={(values) => editarMut.mutate(values)}
      />
    </div>
  );
}
