import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Download, ExternalLink, Eye, FileText, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import {
  listarCpps,
  criarCpp,
  atualizarCpp,
  excluirCpp,
  obterCppPdfUrl,
} from "@/lib/cpp.functions";

export const Route = createFileRoute("/_authenticated/admin/cpp/$grupo")({
  beforeLoad: ({ params }) => {
    if (params.grupo !== "dejem" && params.grupo !== "delegada") throw notFound();
  },
  head: ({ params }) => {
    const grupo = params.grupo === "dejem" ? "DEJEM" : "Delegada";
    const title = `Documentos CPP ${grupo} | Painel Administrativo`;
    const description = `Gerencie os PDFs CPP ${grupo} e as opções de local criadas com cada documento.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: AdminCppGrupoPage,
});

type Item = {
  id: string;
  grupo: string;
  nome: string;
  hora_inicio: string;
  hora_fim: string;
  pdf_path: string;
  pdf_nome: string | null;
  tamanho_bytes: number | null;
  criado_em: string;
  atualizado_em: string;
};

function fmtHora(v: string) {
  const [h, m] = v.split(":");
  return `${h}h${m}`;
}
function fmtBytes(n?: number | null) {
  if (!n && n !== 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("Falha ao ler arquivo"));
    r.onload = () => {
      const s = String(r.result ?? "");
      resolve(s.includes(",") ? s.split(",", 2)[1] : s);
    };
    r.readAsDataURL(file);
  });
}

function AdminCppGrupoPage() {
  const { grupo } = Route.useParams();
  const grupoUpper = grupo.toUpperCase() as "DEJEM" | "DELEGADA";
  const label = grupoUpper === "DEJEM" ? "CPP DEJEM" : "CPP DELEGADA";

  const qc = useQueryClient();
  const listFn = useServerFn(listarCpps);
  const criarFn = useServerFn(criarCpp);
  const atualizarFn = useServerFn(atualizarCpp);
  const excluirFn = useServerFn(excluirCpp);
  const urlFn = useServerFn(obterCppPdfUrl);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-cpp", grupoUpper],
    queryFn: () => listFn({ data: { grupo: grupoUpper } }),
    staleTime: 15_000,
  });
  const itens: Item[] = (data?.itens ?? []) as Item[];

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState<Item | null>(null);
  const [nome, setNome] = useState("");
  const [hIni, setHIni] = useState("");
  const [hFim, setHFim] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [viewer, setViewer] = useState<{ url: string; nome: string } | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);

  function abrirNovo() {
    setEditando(null);
    setNome("");
    setHIni("");
    setHFim("");
    setFile(null);
    setDialogOpen(true);
  }
  function abrirEdicao(it: Item) {
    setEditando(it);
    setNome(it.nome);
    setHIni(it.hora_inicio.slice(0, 5));
    setHFim(it.hora_fim.slice(0, 5));
    setFile(null);
    setDialogOpen(true);
  }

  async function salvar() {
    if (!nome.trim()) return toast.error("Informe o nome");
    if (!hIni || !hFim) return toast.error("Informe os horários");
    if (!editando && !file) return toast.error("Anexe o PDF");
    setSalvando(true);
    try {
      if (editando) {
        const payload: {
          id: string;
          nome: string;
          hora_inicio: string;
          hora_fim: string;
          pdf_base64?: string;
          pdf_nome?: string;
        } = { id: editando.id, nome: nome.trim(), hora_inicio: hIni, hora_fim: hFim };
        if (file) {
          payload.pdf_base64 = await fileToBase64(file);
          payload.pdf_nome = file.name;
        }
        await atualizarFn({ data: payload });
        toast.success("Item atualizado");
      } else {
        if (!file) return;
        const pdf_base64 = await fileToBase64(file);
        const resultado = await criarFn({
          data: {
            grupo: grupoUpper,
            nome: nome.trim(),
            hora_inicio: hIni,
            hora_fim: hFim,
            pdf_base64,
            pdf_nome: file.name,
          },
        });
        toast.success(
          resultado.localCriado
            ? "Documento e Local de Emprego criados"
            : "Documento criado; o Local de Emprego já existia",
        );
      }
      setDialogOpen(false);
      qc.invalidateQueries({ queryKey: ["admin-cpp", grupoUpper] });
      qc.invalidateQueries({ queryKey: ["admin-cpp-locais"] });
      qc.invalidateQueries({ queryKey: ["cpp-locais"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  const excluirMut = useMutation({
    mutationFn: (id: string) => excluirFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Item excluído");
      qc.invalidateQueries({ queryKey: ["admin-cpp", grupoUpper] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function visualizar(it: Item) {
    setViewerLoading(true);
    try {
      const { url, nome } = await urlFn({ data: { id: it.id } });
      setViewer({ url, nome });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setViewerLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 font-admin-body">
      <div className="flex flex-col gap-4 border-b border-border/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
            <Link to="/admin/cpp">
              <ArrowLeft className="mr-1 h-4 w-4" /> CPP
            </Link>
          </Button>
          <div className="admin-section-title">Documentos operacionais</div>
          <h1 className="mt-1 font-admin-display text-2xl font-bold tracking-tight sm:text-3xl">{label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cadastre os PDFs exibidos no botão <strong>Ver CPP</strong>. Ao criar um documento,
            o mesmo nome também será adicionado às opções de Local de Emprego das equipes.
          </p>
        </div>
        <Button onClick={abrirNovo}>
          <Plus className="mr-1 h-4 w-4" /> Novo CPP
        </Button>
      </div>

      <Card className="admin-card shadow-admin-card border-border/60">
        <CardHeader>
          <CardTitle className="font-admin-display">Itens cadastrados</CardTitle>
          <CardDescription>
            PDFs disponíveis para consulta do usuário, ordenados pelo horário de início.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border/60 bg-muted/20 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="w-40">Horário</TableHead>
                  <TableHead className="w-32">Tamanho</TableHead>
                  <TableHead className="w-64 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      <Loader2 className="inline h-4 w-4 animate-spin" /> Carregando…
                    </TableCell>
                  </TableRow>
                ) : itens.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      Nenhum item cadastrado ainda.
                    </TableCell>
                  </TableRow>
                ) : (
                  itens.map((it) => (
                    <TableRow key={it.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          {it.nome}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {fmtHora(it.hora_inicio)} às {fmtHora(it.hora_fim)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {fmtBytes(it.tamanho_bytes)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => visualizar(it)}
                            disabled={viewerLoading}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => abrirEdicao(it)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              if (confirm(`Excluir "${it.nome}"?`)) excluirMut.mutate(it.id);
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar CPP" : "Novo CPP"}</DialogTitle>
            <DialogDescription>
              {editando
                ? "Deixe o campo de PDF em branco para manter o arquivo atual."
                : "Anexe o PDF. O nome informado também será criado como uma opção de Local de Emprego para as equipes."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Operações"
                maxLength={80}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Início</Label>
                <Input type="time" value={hIni} onChange={(e) => setHIni(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Fim</Label>
                <Input type="time" value={hFim} onChange={(e) => setHFim(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>PDF {editando && <span className="text-xs text-muted-foreground">(opcional)</span>}</Label>
              <Input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {editando?.pdf_nome && !file && (
                <p className="text-xs text-muted-foreground">Atual: {editando.pdf_nome}</p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)} disabled={salvando}>
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={salvando}>
              {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewer} onOpenChange={(v) => !v && setViewer(null)}>
        <DialogContent
          className="max-w-[100vw] sm:max-w-[95vw] w-[100vw] sm:w-[95vw] h-[100dvh] sm:h-[92vh] p-0 gap-0 overflow-hidden flex flex-col rounded-none sm:rounded-lg"
        >
          <DialogHeader className="px-3 sm:px-4 py-2.5 border-b flex-row items-center justify-between gap-2 space-y-0 shrink-0">
            <DialogTitle className="truncate text-sm sm:text-base flex-1 min-w-0">
              {viewer?.nome}
            </DialogTitle>
            {viewer && (
              <div className="flex items-center gap-1 shrink-0">
                <Button asChild size="sm" variant="outline">
                  <a href={viewer.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4 sm:mr-1.5" />
                    <span className="hidden sm:inline">Abrir</span>
                  </a>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={viewer.url} download={viewer.nome}>
                    <Download className="h-4 w-4 sm:mr-1.5" />
                    <span className="hidden sm:inline">Baixar</span>
                  </a>
                </Button>
              </div>
            )}
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-hidden bg-muted">
            {viewer && <PdfInlineViewer url={viewer.url} />}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
