import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, FileStack, Loader2, RefreshCw, FileText, Paperclip, ExternalLink } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  listRelatoriosAdmin,
  getRelatorioAdmin,
  getRelatorioPdfAdmin,
  getEscalaPdfAdmin,
  regenerarRelatorioPdf,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/relatorios")({
  component: RelatoriosRecebidos,
});

function fmtDate(v?: string | null) {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString("pt-BR");
  } catch {
    return v;
  }
}
function fmtDateOnly(v?: string | null) {
  if (!v) return "—";
  return v.split("T")[0].split("-").reverse().join("/");
}

function RelatoriosRecebidos() {
  const listFn = useServerFn(listRelatoriosAdmin);
  const getFn = useServerFn(getRelatorioAdmin);
  const pdfFn = useServerFn(getRelatorioPdfAdmin);
  const escalaFn = useServerFn(getEscalaPdfAdmin);
  const regenFn = useServerFn(regenerarRelatorioPdf);

  const [search, setSearch] = useState("");
  const [tipo, setTipo] = useState<"TODOS" | "DJEM" | "DELEGADA">("TODOS");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"relatorio" | "escala">("relatorio");
  const [relatorioUrl, setRelatorioUrl] = useState<string | null>(null);
  const [escalaUrl, setEscalaUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<"relatorio" | "escala" | null>(null);

  const query = useQuery({
    queryKey: ["admin-relatorios", search, tipo, dataInicio, dataFim],
    queryFn: () => listFn({ data: { search, tipo, dataInicio, dataFim, limit: 200 } }),
  });

  const detail = useQuery({
    queryKey: ["admin-relatorio", selectedId],
    enabled: !!selectedId,
    queryFn: () => getFn({ data: { relatorioId: selectedId! } }),
  });

  const openPdf = useMutation({
    mutationFn: (relatorioId: string) => pdfFn({ data: { relatorioId } }),
    onSuccess: (res) => window.open(res.signed_url, "_blank", "noopener,noreferrer"),
    onError: (e: Error) => toast.error(e.message || "Falha ao abrir PDF"),
  });
  const openEscala = useMutation({
    mutationFn: (path: string) => escalaFn({ data: { path } }),
    onSuccess: (res) => window.open(res.signed_url, "_blank", "noopener,noreferrer"),
    onError: (e: Error) => toast.error(e.message || "Falha ao abrir escala"),
  });
  const regen = useMutation({
    mutationFn: (relatorioId: string) => regenFn({ data: { relatorioId } }),
    onSuccess: (res) => {
      toast.success("PDF regerado");
      window.open(res.signed_url, "_blank", "noopener,noreferrer");
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao regerar"),
  });

  const rows = query.data?.relatorios ?? [];

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
              <FileStack className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <CardTitle>Relatórios Recebidos</CardTitle>
              <CardDescription>
                Todos os relatórios enviados. Clique em uma linha para ver detalhes e baixar o PDF.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => query.refetch()}
              disabled={query.isFetching}
            >
              {query.isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span className="ml-1">Atualizar</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Input
              placeholder="Buscar código, OPM, escala, responsável…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select value={tipo} onValueChange={(v) => setTipo(v as typeof tipo)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos os tipos</SelectItem>
                <SelectItem value="DJEM">DJEM</SelectItem>
                <SelectItem value="DELEGADA">Delegada</SelectItem>
              </SelectContent>
            </Select>
            <Input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
            <Input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
          </div>

          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>OPM</TableHead>
                  <TableHead>Chefe de Escala</TableHead>
                  <TableHead className="text-right">Efetivo</TableHead>
                  <TableHead>Enviado em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.isLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      <Loader2 className="inline h-4 w-4 animate-spin mr-2" />
                      Carregando…
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nenhum relatório encontrado.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow
                      key={r.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedId(r.id)}
                    >
                      <TableCell className="font-mono text-xs">{r.codigo_relatorio}</TableCell>
                      <TableCell>
                        <Badge variant={r.tipo_servico === "DJEM" ? "default" : "secondary"}>
                          {r.tipo_servico}
                        </Badge>
                      </TableCell>
                      <TableCell>{fmtDateOnly(r.data_servico)}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{r.opm}</TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {r.chefe_escala_posto} {r.chefe_escala_nome}
                      </TableCell>
                      <TableCell className="text-right">{r.total_efetivo ?? 0}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {fmtDate(r.enviado_em)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPdf.mutate(r.id);
                          }}
                          disabled={openPdf.isPending && openPdf.variables === r.id}
                        >
                          {openPdf.isPending && openPdf.variables === r.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                          <span className="ml-1 hidden md:inline">PDF</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground">{rows.length} relatório(s) exibido(s).</p>
        </CardContent>
      </Card>

      <Dialog
        open={!!selectedId}
        onOpenChange={(o) => {
          if (!o) {
            setSelectedId(null);
            setRelatorioUrl(null);
            setEscalaUrl(null);
            setPreviewTab("relatorio");
          }
        }}
      >
        <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Detalhes do Relatório</DialogTitle>
            <DialogDescription>
              {detail.data?.relatorio?.codigo_relatorio ?? "Carregando…"}
            </DialogDescription>
          </DialogHeader>
          {detail.isLoading ? (
            <div className="py-8 text-center text-muted-foreground">
              <Loader2 className="inline h-4 w-4 animate-spin mr-2" />
              Carregando…
            </div>
          ) : detail.data ? (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <Info label="Tipo" value={detail.data.relatorio.tipo_servico ?? ""} />
                <Info label="Escala" value={detail.data.relatorio.numero_escala ?? ""} />
                <Info label="OPM" value={detail.data.relatorio.opm ?? ""} />
                <Info label="Data" value={fmtDateOnly(detail.data.relatorio.data_servico)} />
                <Info
                  label="Horário"
                  value={`${detail.data.relatorio.hora_inicio} – ${detail.data.relatorio.hora_termino}`}
                />
                <Info label="Total Efetivo" value={String(detail.data.relatorio.total_efetivo ?? 0)} />
                <Info label="Oficiais" value={String(detail.data.relatorio.oficiais ?? 0)} />
                <Info label="Praças" value={String(detail.data.relatorio.pracas ?? 0)} />
                <Info label="Vtr 4 rodas" value={String(detail.data.relatorio.viaturas_4_rodas ?? 0)} />
                <Info label="Vtr 2 rodas" value={String(detail.data.relatorio.viaturas_2_rodas ?? 0)} />
                <Info
                  label="Chefe de Escala"
                  value={`${detail.data.relatorio.chefe_escala_posto} ${detail.data.relatorio.chefe_escala_nome}`}
                />
                <Info label="Enviado em" value={fmtDate(detail.data.relatorio.enviado_em)} />
              </div>

              <div>
                <div className="text-xs uppercase text-muted-foreground mb-1">Histórico</div>
                <div className="rounded border p-2 whitespace-pre-wrap">
                  {detail.data.relatorio.historico}
                </div>
              </div>
              {detail.data.relatorio.observacoes && (
                <div>
                  <div className="text-xs uppercase text-muted-foreground mb-1">Observações</div>
                  <div className="rounded border p-2 whitespace-pre-wrap">
                    {detail.data.relatorio.observacoes}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs uppercase text-muted-foreground mb-1">
                  Equipe ({detail.data.equipe.length})
                </div>
                <div className="rounded border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Posto</TableHead>
                        <TableHead>RE</TableHead>
                        <TableHead>Nome</TableHead>
                        <TableHead>Telefone</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.data.equipe.map((i, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{i.posto_graduacao ?? ""}</TableCell>
                          <TableCell>{i.re ?? ""}</TableCell>
                          <TableCell>{i.nome ?? ""}</TableCell>
                          <TableCell>{i.telefone ?? ""}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div>
                <div className="text-xs uppercase text-muted-foreground mb-1">
                  Distribuição ({detail.data.distribuicao.length})
                </div>
                <div className="rounded border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Viatura</TableHead>
                        <TableHead>Equipe</TableHead>
                        <TableHead>Local</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.data.distribuicao.map((d, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{d.viatura}</TableCell>
                          <TableCell>{d.equipe}</TableCell>
                          <TableCell>{d.local}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <PdfPreview
                relatorioId={detail.data.relatorio.id}
                escalaPath={
                  detail.data.anexos.find((a) => a.tipo_arquivo === "escala_assinada")
                    ?.caminho_storage ?? null
                }
                tab={previewTab}
                setTab={setPreviewTab}
                relatorioUrl={relatorioUrl}
                setRelatorioUrl={setRelatorioUrl}
                escalaUrl={escalaUrl}
                setEscalaUrl={setEscalaUrl}
                loading={loadingPreview}
                setLoading={setLoadingPreview}
                loadRelatorio={async (id) => (await pdfFn({ data: { relatorioId: id } })).signed_url}
                loadEscala={async (p) => (await escalaFn({ data: { path: p } })).signed_url}
              />

              <div className="flex flex-wrap gap-2 pt-2 border-t">
                <Button
                  onClick={() => openPdf.mutate(detail.data!.relatorio.id)}
                  disabled={openPdf.isPending}
                >
                  {openPdf.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  <span className="ml-1">Baixar PDF do Relatório</span>
                </Button>
                {detail.data.anexos
                  .filter((a) => a.tipo_arquivo === "escala_assinada")
                  .map((a) => (
                    <Button
                      key={a.id}
                      variant="outline"
                      onClick={() => openEscala.mutate(a.caminho_storage)}
                      disabled={openEscala.isPending}
                    >
                      <Paperclip className="h-4 w-4" />
                      <span className="ml-1">Baixar Escala Assinada</span>
                    </Button>
                  ))}
                <Button
                  variant="ghost"
                  onClick={() => {
                    regen.mutate(detail.data!.relatorio.id);
                    setRelatorioUrl(null);
                  }}
                  disabled={regen.isPending}
                >
                  {regen.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span className="ml-1">Regerar PDF</span>
                </Button>
              </div>
            </div>
          ) : detail.error ? (
            <div className="text-sm text-destructive">
              {(detail.error as Error).message}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <div className="font-medium">{value || "—"}</div>
    </div>
  );
}

interface PdfPreviewProps {
  relatorioId: string;
  escalaPath: string | null;
  tab: "relatorio" | "escala";
  setTab: (t: "relatorio" | "escala") => void;
  relatorioUrl: string | null;
  setRelatorioUrl: (v: string | null) => void;
  escalaUrl: string | null;
  setEscalaUrl: (v: string | null) => void;
  loading: "relatorio" | "escala" | null;
  setLoading: (v: "relatorio" | "escala" | null) => void;
  loadRelatorio: (id: string) => Promise<string>;
  loadEscala: (path: string) => Promise<string>;
}

function PdfPreview(props: PdfPreviewProps) {
  const {
    relatorioId,
    escalaPath,
    tab,
    setTab,
    relatorioUrl,
    setRelatorioUrl,
    escalaUrl,
    setEscalaUrl,
    loading,
    setLoading,
    loadRelatorio,
    loadEscala,
  } = props;

  useEffect(() => {
    if (tab === "relatorio" && !relatorioUrl && loading !== "relatorio") {
      setLoading("relatorio");
      loadRelatorio(relatorioId)
        .then((url) => setRelatorioUrl(url))
        .catch((e: Error) => toast.error(e.message || "Falha ao carregar PDF"))
        .finally(() => setLoading(null));
    }
    if (tab === "escala" && escalaPath && !escalaUrl && loading !== "escala") {
      setLoading("escala");
      loadEscala(escalaPath)
        .then((url) => setEscalaUrl(url))
        .catch((e: Error) => toast.error(e.message || "Falha ao carregar escala"))
        .finally(() => setLoading(null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, relatorioId, escalaPath]);

  const currentUrl = tab === "relatorio" ? relatorioUrl : escalaUrl;

  return (
    <div className="rounded-lg border overflow-hidden">
      <div className="flex items-center gap-2 border-b bg-muted/40 p-2">
        <Button
          size="sm"
          variant={tab === "relatorio" ? "default" : "ghost"}
          onClick={() => setTab("relatorio")}
        >
          <FileText className="h-4 w-4" />
          <span className="ml-1">Relatório Gerado</span>
        </Button>
        <Button
          size="sm"
          variant={tab === "escala" ? "default" : "ghost"}
          onClick={() => setTab("escala")}
          disabled={!escalaPath}
        >
          <Paperclip className="h-4 w-4" />
          <span className="ml-1">Escala Anexada</span>
        </Button>
        <div className="ml-auto">
          {currentUrl && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.open(currentUrl, "_blank", "noopener,noreferrer")}
            >
              <ExternalLink className="h-4 w-4" />
              <span className="ml-1 hidden sm:inline">Abrir em nova aba</span>
            </Button>
          )}
        </div>
      </div>
      <div className="bg-muted/20 h-[70vh] grid place-items-center">
        {tab === "escala" && !escalaPath ? (
          <p className="text-sm text-muted-foreground">Nenhuma escala anexada.</p>
        ) : loading === tab || !currentUrl ? (
          <div className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando pré-visualização…
          </div>
        ) : (
          <iframe
            key={currentUrl}
            src={currentUrl}
            title={tab === "relatorio" ? "Relatório" : "Escala assinada"}
            className="w-full h-full bg-white"
          />
        )}
      </div>
    </div>
  );
}

