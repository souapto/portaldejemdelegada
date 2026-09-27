import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Users, Loader2, UserPlus, MoreVertical, ShieldCheck, ShieldOff, KeyRound, Trash2, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  listUsuariosAdmin,
  criarUsuarioAdmin,
  promoverParaAdmin,
  revogarAdmin,
  excluirUsuarioAdmin,
  resetarSenhaUsuario,
} from "@/lib/admin.functions";
import { listarUnidades } from "@/lib/unidade.functions";
import { useCurrentProfile } from "@/hooks/use-current-profile";

export const Route = createFileRoute("/_authenticated/admin/usuarios")({
  loader: async ({ context: { queryClient } }) => {
    void queryClient.prefetchQuery({
      queryKey: ["admin-usuarios"],
      queryFn: () => listUsuariosAdmin({ data: undefined }),
    });
  },
  component: Usuarios,
});

const GRADUACOES_PMESP = [
  "Sd PM", "Cb PM", "3º Sgt PM", "2º Sgt PM", "1º Sgt PM", "Sub Ten PM",
  "Asp Of PM", "2º Ten PM", "1º Ten PM", "Cap PM", "Maj PM", "Ten Cel PM", "Cel PM",
];

function iniciais(nome: string | null): string {
  if (!nome) return "?";
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

type UsuarioRow = {
  id: string;
  nome: string | null;
  re: string | null;
  posto_graduacao: string | null;
  unidade: string | null;
  roles: string[];
  total_relatorios: number;
};

function Usuarios() {
  const qc = useQueryClient();
  const { data: me } = useCurrentProfile();
  const fnList = useServerFn(listUsuariosAdmin);
  const fnUnidades = useServerFn(listarUnidades);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-usuarios"],
    queryFn: () => fnList({ data: undefined }),
  });
  const { data: unidadesData } = useQuery({
    queryKey: ["admin-unidades-select"],
    queryFn: () => fnUnidades({}),
    enabled: !!me?.isSuperAdmin,
  });

  const [openCriar, setOpenCriar] = useState(false);
  const [senhaResetada, setSenhaResetada] = useState<{ nome: string; senha: string } | null>(null);
  const [confirmExcluir, setConfirmExcluir] = useState<UsuarioRow | null>(null);
  const [confirmRevogar, setConfirmRevogar] = useState<UsuarioRow | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-usuarios"] });

  const fnPromover = useServerFn(promoverParaAdmin);
  const fnRevogar = useServerFn(revogarAdmin);
  const fnExcluir = useServerFn(excluirUsuarioAdmin);
  const fnReset = useServerFn(resetarSenhaUsuario);

  const mPromover = useMutation({
    mutationFn: (userId: string) => fnPromover({ data: { userId } }),
    onSuccess: () => { toast.success("Usuário promovido a administrador"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const mRevogar = useMutation({
    mutationFn: (userId: string) => fnRevogar({ data: { userId } }),
    onSuccess: () => { toast.success("Acesso de administrador revogado"); invalidate(); setConfirmRevogar(null); },
    onError: (e: Error) => toast.error(e.message),
  });
  const mExcluir = useMutation({
    mutationFn: (userId: string) => fnExcluir({ data: { userId } }),
    onSuccess: () => { toast.success("Usuário excluído"); invalidate(); setConfirmExcluir(null); },
    onError: (e: Error) => toast.error(e.message),
  });
  const mReset = useMutation({
    mutationFn: (u: UsuarioRow) => fnReset({ data: { userId: u.id } }).then((r) => ({ r, u })),
    onSuccess: ({ r, u }) => {
      setSenhaResetada({ nome: u.nome || u.re || "usuário", senha: r.senha });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 font-admin-body">
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="admin-section-title flex items-center gap-2">
            <Users className="h-3.5 w-3.5" /> Administração
          </div>
          <h1 className="mt-1 font-admin-display text-2xl font-bold tracking-tight sm:text-3xl">Usuários</h1>
          <p className="mt-1 text-sm text-muted-foreground">Gerenciar contas e permissões de administrador.</p>
        </div>
        <Button onClick={() => setOpenCriar(true)}>
          <UserPlus className="h-4 w-4 mr-2" />
          Novo administrador
        </Button>
      </div>

      <Card className="admin-card shadow-admin-card border-border/60">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="font-admin-display">Lista de usuários</CardTitle>
              <CardDescription>Todos os usuários cadastrados na plataforma.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-muted-foreground">
              <Loader2 className="inline h-4 w-4 animate-spin mr-2" />
              Carregando…
            </div>
          ) : error ? (
            <div className="text-sm text-destructive">{(error as Error).message}</div>
          ) : (
            <div className="rounded-lg border border-border/60 bg-muted/20 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="font-admin-display text-xs uppercase tracking-wide text-muted-foreground hover:bg-transparent">
                    <TableHead>Nome</TableHead>
                    <TableHead>RE</TableHead>
                    <TableHead>Posto</TableHead>
                    <TableHead>Unidade</TableHead>
                    <TableHead>Perfil</TableHead>
                    <TableHead className="text-right">Relatórios</TableHead>
                    <TableHead className="w-12"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.usuarios ?? []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Nenhum usuário cadastrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    data!.usuarios.map((u) => {
                      const isAdmin = u.roles.includes("administrador");
                      const isSelf = me?.user?.id === u.id;
                      return (
                        <TableRow key={u.id}>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 font-admin-display text-[11px] font-semibold text-primary">
                                {iniciais(u.nome || u.re)}
                              </div>
                              <span className="font-medium">{u.nome || "—"}</span>
                            </div>
                          </TableCell>
                          <TableCell className="tabular-nums">{u.re || "—"}</TableCell>
                          <TableCell>{u.posto_graduacao || "—"}</TableCell>
                          <TableCell>{u.unidade || "—"}</TableCell>
                          <TableCell>
                            {u.roles.length === 0 ? (
                              <span className="text-muted-foreground">—</span>
                            ) : u.roles.map((r) => (
                              <Badge
                                key={r}
                                variant={r === "administrador" ? "default" : "secondary"}
                                className="mr-1"
                              >
                                {r}
                              </Badge>
                            ))}
                          </TableCell>
                          <TableCell className="text-right">{u.total_relatorios}</TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {isAdmin ? (
                                  <DropdownMenuItem
                                    disabled={isSelf || mRevogar.isPending}
                                    onClick={() => setConfirmRevogar(u)}
                                  >
                                    <ShieldOff className="h-4 w-4 mr-2" />
                                    Revogar administrador
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    disabled={mPromover.isPending}
                                    onClick={() => mPromover.mutate(u.id)}
                                  >
                                    <ShieldCheck className="h-4 w-4 mr-2" />
                                    Promover a administrador
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  disabled={mReset.isPending}
                                  onClick={() => mReset.mutate(u)}
                                >
                                  <KeyRound className="h-4 w-4 mr-2" />
                                  Redefinir senha
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive"
                                  disabled={isSelf}
                                  onClick={() => setConfirmExcluir(u)}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Excluir usuário
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <NovoUsuarioDialog
        open={openCriar}
        onOpenChange={setOpenCriar}
        onCreated={invalidate}
        isSuperAdmin={!!me?.isSuperAdmin}
        unidades={(unidadesData?.unidades ?? []) as Array<{ id: number; nome_unidade_curto: string; nome_unidade_longo: string }>}
      />

      {/* Senha redefinida */}
      <Dialog open={!!senhaResetada} onOpenChange={(o) => !o && setSenhaResetada(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Senha redefinida</DialogTitle>
            <DialogDescription>
              Copie a nova senha e envie ao usuário por um canal seguro. Ela não será exibida novamente.
            </DialogDescription>
          </DialogHeader>
          {senhaResetada && (
            <div className="space-y-3">
              <div className="text-sm text-muted-foreground">Usuário: <strong>{senhaResetada.nome}</strong></div>
              <div className="flex items-center gap-2">
                <Input readOnly value={senhaResetada.senha} className="font-mono" />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    navigator.clipboard.writeText(senhaResetada.senha);
                    toast.success("Senha copiada");
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setSenhaResetada(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmar revogar */}
      <AlertDialog open={!!confirmRevogar} onOpenChange={(o) => !o && setConfirmRevogar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revogar acesso de administrador?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmRevogar?.nome || confirmRevogar?.re} perderá o acesso ao painel administrativo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmRevogar && mRevogar.mutate(confirmRevogar.id)}
              disabled={mRevogar.isPending}
            >
              Revogar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmar excluir */}
      <AlertDialog open={!!confirmExcluir} onOpenChange={(o) => !o && setConfirmExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir usuário?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação remove permanentemente a conta de {confirmExcluir?.nome || confirmExcluir?.re}.
              Relatórios enviados por este usuário serão mantidos (sem vínculo).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => confirmExcluir && mExcluir.mutate(confirmExcluir.id)}
              disabled={mExcluir.isPending}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NovoUsuarioDialog({
  open,
  onOpenChange,
  onCreated,
  isSuperAdmin,
  unidades,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
  isSuperAdmin: boolean;
  unidades: Array<{ id: number; nome_unidade_curto: string; nome_unidade_longo: string }>;
}) {
  const fn = useServerFn(criarUsuarioAdmin);
  const [form, setForm] = useState({
    email: "",
    senha: "",
    nome: "",
    re: "",
    posto_graduacao: "",
    unidade: "",
    administrador: true,
    unidade_id: undefined as number | undefined,
  });
  const [showSenha, setShowSenha] = useState(false);

  const m = useMutation({
    mutationFn: () => fn({ data: form }),
    onSuccess: () => {
      toast.success("Usuário criado com sucesso");
      onCreated();
      onOpenChange(false);
      setForm({ email: "", senha: "", nome: "", re: "", posto_graduacao: "", unidade: "", administrador: true, unidade_id: undefined });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const gerarSenha = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
    const buf = new Uint8Array(14);
    crypto.getRandomValues(buf);
    const s = Array.from(buf, (b) => chars[b % chars.length]).join("");
    setForm((f) => ({ ...f, senha: s }));
    setShowSenha(true);
  };

  const podeSalvar =
    form.email.trim().length > 3 &&
    form.senha.length >= 8 &&
    form.nome.trim().length > 0 &&
    form.re.trim().length > 0 &&
    form.posto_graduacao.length > 0 &&
    (!isSuperAdmin || form.unidade_id !== undefined);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo usuário</DialogTitle>
          <DialogDescription>
            A senha será definida agora. O usuário poderá alterá-la depois de fazer login.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {isSuperAdmin && (
            <div>
              <Label>Unidade vinculada</Label>
              <Select
                value={form.unidade_id?.toString() ?? ""}
                onValueChange={(v) => setForm({ ...form, unidade_id: v ? Number(v) : undefined })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a unidade" />
                </SelectTrigger>
                <SelectContent>
                  {unidades.map((u) => (
                    <SelectItem key={u.id} value={u.id.toString()}>
                      {u.nome_unidade_curto}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                Como super administrador, você pode criar o usuário em qualquer unidade.
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nome completo</Label>
              <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} maxLength={120} />
            </div>
            <div>
              <Label>RE</Label>
              <Input value={form.re} onChange={(e) => setForm({ ...form, re: e.target.value })} maxLength={20} placeholder="123456-0" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Posto/Graduação</Label>
              <Select value={form.posto_graduacao} onValueChange={(v) => setForm({ ...form, posto_graduacao: v })}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {GRADUACOES_PMESP.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Unidade</Label>
              <Input value={form.unidade} onChange={(e) => setForm({ ...form, unidade: e.target.value })} maxLength={120} />
            </div>
          </div>
          <div>
            <Label>E-mail</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={255} />
          </div>
          <div>
            <Label>Senha inicial (mínimo 8 caracteres)</Label>
            <div className="flex items-center gap-2">
              <Input
                type={showSenha ? "text" : "password"}
                value={form.senha}
                onChange={(e) => setForm({ ...form, senha: e.target.value })}
                maxLength={72}
                className="font-mono"
              />
              <Button type="button" variant="outline" onClick={() => setShowSenha((s) => !s)}>
                {showSenha ? "Ocultar" : "Mostrar"}
              </Button>
              <Button type="button" variant="outline" onClick={gerarSenha}>Gerar</Button>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={form.administrador}
              onCheckedChange={(v) => setForm({ ...form, administrador: v === true })}
            />
            Conceder acesso de administrador
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => m.mutate()} disabled={!podeSalvar || m.isPending}>
            {m.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Criar usuário
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
