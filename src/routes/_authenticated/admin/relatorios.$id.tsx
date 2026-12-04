import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { abrirUrlDownload } from "@/lib/download-url";
import { linkWhatsapp } from "@/lib/whatsapp-link";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Printer,
  Trash2,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  getRelatorioAdmin,
  getRelatorioPdfAdmin,
  getEscalaPdfAdmin,
  
  excluirRelatorioAdmin,
} from "@/lib/admin.functions";
import { RELATORIOS_SEARCH_DEFAULTS } from "./relatorios.index";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import { CompletarEscalaDialog } from "@/components/admin/completar-escala-dialog";
import { completarComEscalaCadastrada } from "@/lib/relatorio-composicao.functions";

export const Route = createFileRoute("/_authenticated/admin/relatorios/$id")({
  head: () => ({ meta: [
    { title: "Detalhes do Relatório | Portal DEJEM e Delegada" },
    { name: "description", content: "Confira a escala, equipes, anexos e dados do relatório recebido." },
    { property: "og:title", content: "Detalhes do Relatório | Portal DEJEM e Delegada" },
    { property: "og:description", content: "Confira a escala, equipes, anexos e dados do relatório recebido." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: RelatorioDetalhePage,
});

function fmtDate(v?: string | null) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString("pt-BR"); } catch { return v; }
}
function fmtDateOnly(v?: string | null) {
  if (!v) return "—";
  return v.split("T")[0].split("-").reverse().join("/");
}
function fmtHora(v?: string | null) {
  if (!v) return "—";
  return v.slice(0, 5);
}

function RelatorioDetalhePage() {
  const { id } = Route.useParams();
  const getFn = useServerFn(getRelatorioAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const escalaFn = useServerFn(getEscalaPdfAdmin);
  const completarFn = useServerFn(completarComEscalaCadastrada);
  
  const excluirFn = useServerFn(excluirRelatorioAdmin);
  const navigate = useNavigate();
  const router = useRouter();
  const voltar = () => {
    if (typeof window !== "undefined" && router.history.canGoBack()) {
      router.history.back();
      return;
    }
    navigate({ to: "/admin/relatorios", search: RELATORIOS_SEARCH_DEFAULTS });
  };
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-relatorio", id],
    queryFn: () => getFn({ data: { relatorioId: id } }),
  });

  const [tab, setTab] = useState<"relatorio" | "escala">("relatorio");
  const [relatorioUrl, setRelatorioUrl] = useState<string | null>(null);
  const [escalaUrl, setEscalaUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<"relatorio" | "escala" | null>(null);
  const completar = useMutation({
    mutationFn: async () => {
      const escala = query.data?.escalaCadastrada;
      if (!escala) throw new Error("Escala não encontrada.");
      return completarFn({ data: { relatorioId: id, escalaId: escala.id } });
    },
    onSuccess: () => {
      setRelatorioUrl(null); setEscalaUrl(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-relatorio", id] });
      void queryClient.invalidateQueries({ queryKey: ["admin-relatorios"] });
      toast.success("PDF completado com a escala cadastrada.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const escalaAnexo = query.data?.anexos.find((a) => a.tipo_arquivo === "escala_assinada");

  useEffect(() => {
    let cancel = false;
    async function load() {
      if (!query.data) return;
      if (tab === "relatorio" && !relatorioUrl) {
        setLoadingPreview("relatorio");
        try {
          const res = await pdfFn({ data: { relatorioId: id, intent: "visualizar" } });
          if (!cancel) setRelatorioUrl(res.signed_url);
        } catch (e) {
          toast.error((e as Error).message || "Falha ao carregar PDF");
        } finally {
          if (!cancel) setLoadingPreview(null);
        }
      } else if (tab === "escala" && escalaAnexo && !escalaUrl) {
        setLoadingPreview("escala");
        try {
          const res = await escalaFn({
            data: { path: escalaAnexo.caminho_storage, relatorioId: id, intent: "visualizar" },
          });
          if (!cancel) setEscalaUrl(res.signed_url);
        } catch (e) {
          toast.error((e as Error).message || "Falha ao carregar escala");
        } finally {
          if (!cancel) setLoadingPreview(null);
        }
      }
    }
    void load();
    return () => { cancel = true; };
  }, [tab, query.data, escalaAnexo, relatorioUrl, escalaUrl, id, pdfFn, escalaFn]);

  const baixarPdf = useMutation({
    mutationFn: () => pdfFn({ data: { relatorioId: id, intent: "baixar" } }),
    onSuccess: (res) => abrirUrlDownload(res.signed_url, res.filename),
    onError: (e: Error) => toast.error(e.message || "Falha ao baixar PDF"),
  });

  const baixarEscala = useMutation({
    mutationFn: (path: string) => escalaFn({ data: { path, relatorioId: id, intent: "baixar" } }),
    onSuccess: (res) => abrirUrlDownload(res.signed_url),
    onError: (e: Error) => toast.error(e.message || "Falha ao baixar escala"),
  });

  const excluir = useMutation({
    mutationFn: () => excluirFn({ data: { id } }),
    onSuccess: (res) => {
      toast.success(
        res?.codigo_relatorio
          ? `Relatório ${res.codigo_relatorio} excluído.`
          : "Relatório excluído.",
      );
      queryClient.invalidateQueries({ queryKey: ["admin-relatorios"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      void navigate({ to: "/admin/relatorios", search: RELATORIOS_SEARCH_DEFAULTS });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao excluir relatório"),
  });

  if (query.isLoading) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center text-muted-foreground">
        <Loader2 className="inline h-5 w-5 animate-spin mr-2" /> Carregando…
      </div>
    );
  }
  if (query.error) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center text-destructive">
        {(query.error as Error).message}
      </div>
    );
  }
  if (!query.data) return null;

  const { relatorio, equipe, distribuicao, autor } = query.data;

  return (
    <div className="max-w-6xl mx-auto space-y-5 font-admin-body">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="sm" onClick={voltar}>
            <ArrowLeft className="h-4 w-4" />
            <span className="ml-1">Voltar</span>
          </Button>
          <div className="min-w-0">
            <h2 className="font-admin-display text-xl font-bold tracking-tight flex items-center gap-2">
              <span className="font-mono text-sm">{relatorio.codigo_relatorio}</span>
              <Badge variant={relatorio.tipo_servico === "DEJEM" ? "default" : "secondary"}>
                {relatorio.tipo_servico}
              </Badge>
            </h2>
            <p className="text-xs text-muted-foreground">Enviado {fmtDate(relatorio.enviado_em)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => baixarPdf.mutate()} disabled={baixarPdf.isPending}>
            {baixarPdf.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="ml-1">Baixar Relatório</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Mais opções" title="Mais opções">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {escalaAnexo ? (
                <DropdownMenuItem onSelect={() => baixarEscala.mutate(escalaAnexo.caminho_storage)} disabled={baixarEscala.isPending}>
                  {baixarEscala.isPending ? <Loader2 className="animate-spin" /> : <Paperclip />}
                  Baixar Escala
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem asChild>
                <Link to="/admin/relatorios/$id/imprimir" params={{ id }} target="_blank" rel="noopener noreferrer">
                  <Printer />
                  Imprimir
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {/* Botão "Regerar PDF" removido: a regeração não preserva assinaturas
              (que só existem no dispositivo do responsável) e produziria um
              PDF sem valor legal. */}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                disabled={excluir.isPending}
              >
                {excluir.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                <span className="ml-1">Excluir</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir relatório?</AlertDialogTitle>
                <AlertDialogDescription>
                  O relatório <span className="font-semibold">{relatorio.codigo_relatorio}</span> e
                  todos os dados vinculados (equipe, distribuição, anexos e PDF) serão removidos
                  permanentemente. Esta ação não pode ser desfeita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => excluir.mutate()}
                  disabled={excluir.isPending}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Excluir definitivamente
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {query.data.escalaIncluida === false && query.data.escalaCadastrada && (
        <section role="status" className="space-y-3 border-l-4 border-info bg-info/10 p-4">
          <div><h3 className="font-semibold">Escala já cadastrada no sistema</h3><p className="mt-1 text-sm text-muted-foreground">A escala {relatorio.numero_escala} está disponível. Falta apenas incluí-la no PDF recebido, preservando o relatório assinado.</p></div>
          <AlertDialog>
            <AlertDialogTrigger asChild><Button disabled={completar.isPending}>{completar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Completar PDF com escala cadastrada</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Incluir a escala no PDF?</AlertDialogTitle><AlertDialogDescription>Escala {relatorio.numero_escala}: {query.data.escalaCadastrada.nome}. A escala ficará antes do relatório, mantendo as páginas assinadas.</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => completar.mutate()} disabled={completar.isPending}>Confirmar inclusão</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}
      {query.data.escalaIncluida === false && !query.data.escalaCadastrada && query.data.cadastroEscalaVerificado && (
        <section role="status" className="space-y-3 border-l-4 border-warning bg-warning/10 p-4">
          <div><h3 className="font-semibold">Falta anexar a escala</h3><p className="mt-1 text-sm text-muted-foreground">ID da escala: {relatorio.numero_escala}. O PDF recebido contém apenas o relatório.</p></div>
          <CompletarEscalaDialog relatorioId={id} codigo={relatorio.numero_escala ?? ""} onCompleted={() => {
            setRelatorioUrl(null); setEscalaUrl(null);
            void queryClient.invalidateQueries({ queryKey: ["admin-relatorio", id] });
            void queryClient.invalidateQueries({ queryKey: ["admin-relatorios"] });
            void queryClient.invalidateQueries({ queryKey: ["admin-escalas"] });
          }} />
        </section>
      )}
      {query.data.escalaIncluida === null && <p className="text-sm text-muted-foreground">Não foi possível confirmar a presença da escala no PDF recebido.</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <Section title="Identificação">
            <Info label="Nº Escala" value={relatorio.numero_escala} />
            <Info label="OPM" value={relatorio.opm} />
            <Info label="Livro ID" value={relatorio.livro_id} />
            <Info label="Protocolo" value={relatorio.protocolo} />
            <div>
              <div className="text-xs uppercase text-muted-foreground">Data</div>
              <div className="font-medium inline-flex items-center gap-2">
                {fmtDateOnly(relatorio.data_servico) || "—"}
                {(relatorio as { data_suspeita?: boolean }).data_suspeita ? (
                  <Badge variant="destructive">Data suspeita</Badge>
                ) : null}
              </div>
            </div>
            <Info label="Horário" value={`${fmtHora(relatorio.hora_inicio)} – ${fmtHora(relatorio.hora_termino)}`} />
            <Info label="Processo SEI" value={relatorio.processo_sei ?? "—"} />
          </Section>

          <Section title="Efetivo">
            <Info label="Oficiais" value={String(relatorio.oficiais ?? 0)} />
            <Info label="Praças" value={String(relatorio.pracas ?? 0)} />
            <Info label="Total" value={String(relatorio.total_efetivo ?? 0)} />
            <Info label="Vtr 4 rodas" value={String(relatorio.viaturas_4_rodas ?? 0)} />
            <Info label="Vtr 2 rodas" value={String(relatorio.viaturas_2_rodas ?? 0)} />
          </Section>

          <Card className="admin-card">
            <CardHeader><CardTitle className="text-base font-admin-display">Equipe ({equipe.length})</CardTitle></CardHeader>
            <CardContent>
              {equipe.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem integrantes cadastrados.</p>
              ) : (
                <div className="rounded-lg border border-border/60 overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow className="border-b border-border/60">
                        <TableHead>Posto</TableHead>
                        <TableHead>RE</TableHead>
                        <TableHead>Nome</TableHead>
                        <TableHead>Telefone</TableHead>
                        <TableHead>Situação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {equipe.map((i, idx) => (
                        <TableRow key={idx} className={i.ausente ? "bg-destructive/5" : undefined}>
                          <TableCell>{i.posto_graduacao ?? ""}</TableCell>
                          <TableCell>{i.re ?? ""}</TableCell>
                          <TableCell>{i.nome ?? ""}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            {i.ausente ? (
                              "—"
                            ) : (
                              <div className="flex items-center gap-2">
                                <span>{i.telefone ?? ""}</span>
                                {linkWhatsapp(i.telefone) ? (
                                  <a
                                    href={linkWhatsapp(i.telefone) ?? "#"}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Abrir conversa no WhatsApp com ${i.nome ?? "integrante"}`}
                                    title="Abrir conversa no WhatsApp"
                                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-emerald-50 transition-colors hover:bg-emerald-500"
                                  >
                                    <MessageCircle className="h-4 w-4" />
                                  </a>
                                ) : null}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            {i.ausente ? (
                              <Badge variant="destructive">AUSENTE</Badge>
                            ) : (
                              <Badge variant="outline">Presente</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="admin-card">
            <CardHeader><CardTitle className="text-base font-admin-display">Distribuição ({distribuicao.length})</CardTitle></CardHeader>
            <CardContent>
              {distribuicao.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem distribuição cadastrada.</p>
              ) : (
                <div className="rounded-lg border border-border/60 overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow className="border-b border-border/60">
                        <TableHead>Viatura</TableHead>
                        <TableHead>Equipe</TableHead>
                        <TableHead>Local</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {distribuicao.map((d, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{d.viatura}</TableCell>
                          <TableCell>{d.equipe}</TableCell>
                          <TableCell>{d.local}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="admin-card">
            <CardHeader><CardTitle className="text-base font-admin-display">Histórico</CardTitle></CardHeader>
            <CardContent>
              <div className="whitespace-pre-wrap text-sm rounded-lg border border-border/60 p-3 bg-muted/40">
                {relatorio.historico || "—"}
              </div>
            </CardContent>
          </Card>

          {relatorio.observacoes ? (
            <Card className="admin-card">
              <CardHeader><CardTitle className="text-base font-admin-display">Observações</CardTitle></CardHeader>
              <CardContent>
                <div className="whitespace-pre-wrap text-sm rounded-lg border border-border/60 p-3 bg-muted/40">
                  {relatorio.observacoes}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Section title="Responsáveis">
            <Info label="Chefe de Escala" value={`${relatorio.chefe_escala_posto ?? ""} ${relatorio.chefe_escala_nome ?? ""}`.trim()} />
            <Info label="Coordenador" value={`${relatorio.coordenador_posto ?? ""} ${relatorio.coordenador_nome ?? ""}`.trim()} />
            {autor ? (
              <Info label="Enviado por" value={`${autor.posto_graduacao ?? ""} ${autor.nome ?? ""} ${autor.re ? `(RE ${autor.re})` : ""}`.trim()} />
            ) : null}
          </Section>

          <IntegridadeColetaCard relatorio={relatorio as never} />
          <IntegridadePdfCard relatorio={relatorio as never} />
        </div>

        <div className="space-y-4">
          <Card className="admin-card">
            <CardHeader>
              <CardTitle className="text-base font-admin-display flex items-center gap-2">
                <Eye className="h-4 w-4" /> Pré-visualização
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
                <TabsList className="w-full">
                  <TabsTrigger value="relatorio" className="flex-1">
                    <FileText className="h-4 w-4 mr-1" /> Relatório
                  </TabsTrigger>
                  <TabsTrigger value="escala" className="flex-1" disabled={!escalaAnexo}>
                    <Paperclip className="h-4 w-4 mr-1" /> Escala incluída
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="relatorio" className="mt-3">
                  <PreviewBox
                    url={relatorioUrl}
                    loading={loadingPreview === "relatorio"}
                    empty="Sem PDF disponível."
                  />
                </TabsContent>
                <TabsContent value="escala" className="mt-3">
                  {escalaAnexo ? (
                    <PreviewBox
                      url={escalaUrl}
                      loading={loadingPreview === "escala"}
                      empty="Sem escala anexada."
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground p-4 text-center">
                      Nenhuma escala assinada foi anexada.
                    </p>
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="admin-card">
      <CardHeader><CardTitle className="text-base font-admin-display">{title}</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">{children}</CardContent>
    </Card>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-medium">{value && value.trim() ? value : "—"}</div>
    </div>
  );
}

function PreviewBox({ url, loading, empty }: { url: string | null; loading: boolean; empty: string }) {
  if (loading) {
    return (
      <div className="h-[500px] grid place-items-center rounded-lg border border-border/60 bg-muted/40 text-muted-foreground text-sm">
        <div><Loader2 className="inline h-4 w-4 animate-spin mr-2" /> Carregando…</div>
      </div>
    );
  }
  if (!url) {
    return (
      <div className="h-[500px] grid place-items-center rounded-lg border border-border/60 bg-muted/40 text-sm text-muted-foreground">
        {empty}
      </div>
    );
  }
  return (
    <div className="h-[500px] overflow-hidden rounded-lg border border-border/60 bg-background">
      <PdfInlineViewer url={url} />
    </div>
  );
}

type PosseEvento = {
  em?: string;
  tipo?: "criado" | "posse_trocada";
  re_anterior?: string | null;
  re_novo?: string;
  device_anterior?: string | null;
  device_novo?: string;
  assinaturas_apagadas?: boolean;
};

function short(id?: string | null) {
  if (!id) return "—";
  return id.length > 10 ? `…${id.slice(-8)}` : id;
}

function IntegridadeColetaCard({
  relatorio,
}: {
  relatorio: {
    re_responsavel?: string | null;
    device_id?: string | null;
    trocou_de_dispositivo?: boolean | null;
    historico_posses?: PosseEvento[] | null;
  };
}) {
  const historico: PosseEvento[] = Array.isArray(relatorio.historico_posses)
    ? relatorio.historico_posses
    : [];
  const trocou = !!relatorio.trocou_de_dispositivo;
  return (
      <Card className={trocou ? "admin-card border-destructive/30" : "admin-card"}>
      <CardHeader>
        <CardTitle className="text-base font-admin-display flex items-center gap-2">
          Integridade da coleta
          {trocou ? (
            <Badge variant="destructive">Trocou de dispositivo</Badge>
          ) : (
            <Badge variant="secondary">Mesmo dispositivo</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Info label="RE responsável" value={relatorio.re_responsavel ?? "—"} />
          <Info label="Dispositivo final" value={short(relatorio.device_id)} />
          <Info label="Trocas de posse" value={String(historico.filter((h) => h.tipo === "posse_trocada").length)} />
        </div>
        {historico.length > 0 ? (
          <div className="rounded-lg border border-border/60">
            <div className="px-3 py-2 border-b border-border/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground bg-muted/40">
              Histórico de posses
            </div>
            <ul className="divide-y divide-border/60">
              {historico.map((h, i) => (
                <li key={i} className="px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {h.em ? new Date(h.em).toLocaleString("pt-BR") : "—"}
                    </span>
                    {h.tipo === "posse_trocada" ? (
                      <Badge variant="destructive">Posse trocada</Badge>
                    ) : (
                      <Badge variant="secondary">Iniciado</Badge>
                    )}
                  </div>
                  <div className="mt-1 text-xs">
                    {h.tipo === "posse_trocada" ? (
                      <>
                        RE <strong>{h.re_anterior ?? "—"}</strong> (aparelho {short(h.device_anterior)}){" "}
                        → RE <strong>{h.re_novo}</strong> (aparelho {short(h.device_novo)}).{" "}
                        {h.assinaturas_apagadas ? "Assinaturas anteriores foram apagadas." : ""}
                      </>
                    ) : (
                      <>
                        Preenchimento iniciado por RE <strong>{h.re_novo}</strong>{" "}
                        no aparelho {short(h.device_novo)}.
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Sem registro de trocas — preenchimento feito em um único aparelho.</p>
        )}
      </CardContent>
    </Card>
  );
}

function IntegridadePdfCard({
  relatorio,
}: {
  relatorio: {
    pdf_sha256?: string | null;
    pdf_versao?: number | null;
    pdf_regerado_em?: string | null;
    pdf_regerado_por?: string | null;
  };
}) {
  const sha = relatorio.pdf_sha256 ?? "";
  const versao = relatorio.pdf_versao ?? 1;
  const regerado = !!relatorio.pdf_regerado_em && versao > 1;
  return (
    <Card className={regerado ? "admin-card border-destructive/30" : "admin-card"}>
      <CardHeader>
        <CardTitle className="text-base font-admin-display flex items-center gap-2">
          Integridade do PDF
          {regerado ? (
            <Badge variant="destructive">Regerado ({versao}ª versão)</Badge>
          ) : (
            <Badge variant="secondary">Original</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div>
          <div className="text-xs uppercase text-muted-foreground">SHA-256</div>
          <div className="font-mono text-[11px] break-all">{sha || "—"}</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Info label="Versão do PDF" value={String(versao)} />
          <Info
            label="Última regeração"
            value={
              relatorio.pdf_regerado_em
                ? new Date(relatorio.pdf_regerado_em).toLocaleString("pt-BR")
                : "—"
            }
          />
        </div>
        <p className="text-[11px] text-muted-foreground">
          O hash é recalculado a cada regeração. Se o SHA-256 do arquivo baixado bater com este
          valor, o PDF não foi alterado após a geração.
        </p>
      </CardContent>
    </Card>
  );
}
