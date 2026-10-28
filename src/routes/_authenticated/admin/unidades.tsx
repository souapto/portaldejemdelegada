import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Building2, Loader2, Plus, ShieldAlert, UserPlus } from "lucide-react";
import {
  alternarUnidadeAtiva,
  criarUnidade,
  listarUnidades,
} from "@/lib/unidade.functions";
import { criarUsuarioAdmin } from "@/lib/admin.functions";
import { UnidadeLink } from "@/components/admin/unidade-link";
import { linkUnidade } from "@/lib/unidade-links";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/unidades")({
  ssr: false,
  component: AdminUnidadesPage,
  head: () => ({
    meta: [
      { title: "Unidades — Portal DEJEM/Delegada" },
      {
        name: "description",
        content:
          "Gestão das unidades (batalhões) atendidas pelo portal de relatórios DEJEM e Atividade Delegada.",
      },
      { property: "og:title", content: "Unidades — Portal DEJEM/Delegada" },
      {
        property: "og:description",
        content: "Cadastro e ativação de batalhões no portal de relatórios de serviço.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type UnidadeRow = {
  id: number;
  nome_portal: string;
  nome_unidade_curto: string;
  nome_unidade_longo: string;
  slug: string | null;
  ativo: boolean;
  atualizado_em: string | null;
};

function AdminUnidadesPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listarUnidades);
  const criarFn = useServerFn(criarUnidade);
  const alternarFn = useServerFn(alternarUnidadeAtiva);

  const [curto, setCurto] = useState("");
  const [longo, setLongo] = useState("");
  const [slug, setSlug] = useState("");
  const [adminDialog, setAdminDialog] = useState<UnidadeRow | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-unidades"],
    queryFn: () => listFn({}),
    retry: false,
  });
  const rows = (data?.unidades ?? []) as UnidadeRow[];

  const criarMut = useMutation({
    mutationFn: () =>
      criarFn({
        data: {
          nome_unidade_curto: curto.trim(),
          nome_unidade_longo: longo.trim(),
          slug: slug.trim().toLowerCase(),
        },
      }),
    onSuccess: () => {
      toast.success("Unidade criada");
      setCurto("");
      setLongo("");
      setSlug("");
      qc.invalidateQueries({ queryKey: ["admin-unidades"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const alternarMut = useMutation({
    mutationFn: (v: { id: number; ativo: boolean }) => alternarFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-unidades"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="mx-auto mt-10 max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            Acesso restrito
          </CardTitle>
          <CardDescription>
            Esta área é exclusiva do super administrador do portal.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="admin-section-title">Sistema</p>
          <h1 className="mt-1 font-admin-display text-3xl font-bold tracking-tight">Unidades</h1>
          <p className="mt-1 max-w-2xl font-admin-body text-sm text-muted-foreground">
            Cada unidade (batalhão) tem escalas, relatórios, categorias e administradores próprios.
          </p>
        </div>
        <span className="self-start rounded-full border border-border/60 bg-muted/40 px-3 py-1.5 text-sm font-medium tabular-nums text-foreground sm:self-auto">
          {rows.length} {rows.length === 1 ? "unidade" : "unidades"}
        </span>
      </header>

      <Card className="admin-card border-primary/30 bg-primary/5 shadow-admin-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-admin-display text-base">
            <Plus className="h-4 w-4 text-primary" /> Nova unidade
          </CardTitle>
          <CardDescription>
            Basta o nome e o identificador — depois, use o botão <strong>Criar administrador</strong> na lista abaixo.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="curto">Nome curto</Label>
            <Input
              id="curto"
              value={curto}
              onChange={(e) => setCurto(e.target.value)}
              placeholder="14º BPM/M"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="longo">Nome completo</Label>
            <Input
              id="longo"
              value={longo}
              onChange={(e) => setLongo(e.target.value)}
              placeholder="14º Batalhão de Polícia Militar Metropolitano"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slug">Identificador</Label>
            <Input
              id="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="14-bpm-m"
            />
            {linkUnidade(slug.trim().toLowerCase()) && <p className="break-all text-xs text-muted-foreground">{linkUnidade(slug.trim().toLowerCase())}</p>}
          </div>
          <div className="sm:col-span-3">
            <Button
              onClick={() => criarMut.mutate()}
              disabled={
                criarMut.isPending || !curto.trim() || !longo.trim() || !slug.trim()
              }
            >
              {criarMut.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Building2 className="mr-2 h-4 w-4" />
              )}
              Criar unidade
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="admin-card shadow-admin-card">
        <CardHeader>
          <CardTitle className="font-admin-display text-base">Unidades cadastradas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 md:hidden">
            {rows.map((u) => <div key={u.id} className="space-y-3 rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{u.nome_unidade_curto}</h2><p className="text-xs text-muted-foreground">{u.nome_unidade_longo}</p></div><Badge variant={u.ativo ? "default" : "secondary"}>{u.ativo ? "Ativa" : "Inativa"}</Badge></div>
              <UnidadeLink slug={u.slug} ativo={u.ativo} />
              <div className="flex items-center justify-between gap-2"><Switch aria-label={`Ativar ${u.nome_unidade_curto}`} checked={u.ativo} onCheckedChange={(ativo) => alternarMut.mutate({ id: u.id, ativo })} /><Button variant="outline" size="sm" onClick={() => setAdminDialog(u)}><UserPlus className="size-4" />Criar administrador</Button></div>
            </div>)}
          </div>
          <div className="hidden overflow-x-auto rounded-xl border border-border/60 bg-card md:block">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="border-b border-border/60 hover:bg-transparent">
                  <TableHead className="w-14 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">#</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Unidade</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Identificador</TableHead>
                  <TableHead className="w-28 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ativa</TableHead>
                  <TableHead className="w-44 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow
                    key={u.id}
                    className="group border-b border-border/40 transition-colors hover:bg-muted/50"
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground">{u.id}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                          {u.nome_unidade_curto.replace(/[^\dA-Za-z]/g, "").slice(0, 3) || "PM"}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{u.nome_unidade_curto}</div>
                          <div className="truncate text-xs text-muted-foreground">{u.nome_unidade_longo}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-mono text-[11px]">
                        {u.slug ?? `unidade-${u.id}`}
                      </Badge>
                      <div className="mt-2"><UnidadeLink slug={u.slug} ativo={u.ativo} /></div>
                    </TableCell>
                    <TableCell>
                      <p className="mb-2 text-xs text-muted-foreground">{u.ativo ? "Ativa" : "Inativa"}</p>
                      <Switch
                        aria-label={`Ativar ${u.nome_unidade_curto}`}
                        checked={u.ativo}
                        onCheckedChange={(v) => alternarMut.mutate({ id: u.id, ativo: v })}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAdminDialog(u)}
                        className="h-8 text-xs font-bold"
                      >
                        <UserPlus className="mr-1.5 h-3.5 w-3.5" />
                        Criar administrador
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-16 text-center text-sm text-muted-foreground">
                      Nenhuma unidade cadastrada.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <CriarAdminDialog unidade={adminDialog} onClose={() => setAdminDialog(null)} />
    </div>
  );
}

function CriarAdminDialog({
  unidade,
  onClose,
}: {
  unidade: UnidadeRow | null;
  onClose: () => void;
}) {
  const criarFn = useServerFn(criarUsuarioAdmin);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      criarFn({
        data: {
          nome: nome.trim(),
          email: email.trim(),
          senha,
          administrador: true,
          unidade_id: unidade!.id,
        },
      }),
    onSuccess: () => {
      toast.success(`Administrador criado para ${unidade?.nome_unidade_curto}`);
      setNome("");
      setEmail("");
      setSenha("");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!unidade} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo administrador — {unidade?.nome_unidade_curto}</DialogTitle>
          <DialogDescription>
            Basta nome, login e senha. RE, graduação e demais dados podem ser
            completados depois pelo próprio administrador da unidade.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="adm-nome">Nome</Label>
            <Input
              id="adm-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome do administrador"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adm-email">Login (e-mail)</Label>
            <Input
              id="adm-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@unidade.pm"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="adm-senha">Senha inicial</Label>
            <Input
              id="adm-senha"
              type="text"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={() => mut.mutate()}
            disabled={
              mut.isPending || !nome.trim() || !email.trim() || senha.length < 8
            }
          >
            {mut.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="mr-2 h-4 w-4" />
            )}
            Criar administrador
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
