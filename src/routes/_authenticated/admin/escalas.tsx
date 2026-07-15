import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Download, FileText, Loader2, Search, Trash2, UploadCloud } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  listEscalasAdmin,
  registrarEscalaUpload,
  excluirEscalaAdmin,
  parseCodigoDoNomeArquivo,
} from "@/lib/escalas.functions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/admin/escalas")({
  component: AdminEscalasPage,
});

function fmtBytes(n?: number | null) {
  if (!n && n !== 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
function fmtDate(v?: string | null) {
  if (!v) return "—";
  try { return new Date(v).toLocaleString("pt-BR"); } catch { return v; }
}

function AdminEscalasPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listEscalasAdmin);
  const registrarFn = useServerFn(registrarEscalaUpload);
  const excluirFn = useServerFn(excluirEscalaAdmin);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-escalas", search],
    queryFn: () => listFn({ data: { search, page: 1, pageSize: 100 } }),
    staleTime: 15_000,
  });

  const excluirMut = useMutation({
    mutationFn: (id: string) => excluirFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Escala excluída");
      qc.invalidateQueries({ queryKey: ["admin-escalas"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    let ok = 0;
    let fail = 0;
    for (const file of Array.from(files)) {
      try {
        const codigo = parseCodigoDoNomeArquivo(file.name);
        if (!codigo) throw new Error(`Nome fora do padrão: ${file.name}`);
        const tipoUpper = file.name.toUpperCase();
        const tipo: "DEJEM" | "DELEGADA" | undefined = tipoUpper.includes("BTL")
          || tipoUpper.includes("DELEGAD") ? "DELEGADA" : "DEJEM";
        // caminho único no bucket para não sobrescrever versões antigas
        const ts = Date.now();
        const rand = Math.random().toString(36).slice(2, 8);
        const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_");
        const storagePath = `${codigo}/${ts}_${rand}_${safeName}`;

        const { error: upErr } = await supabase.storage
          .from("escalas")
          .upload(storagePath, file, {
            contentType: file.type || "application/pdf",
            upsert: false,
          });
        if (upErr) throw upErr;

        await registrarFn({
          data: {
            nome_arquivo: file.name,
            storage_path: storagePath,
            tamanho_bytes: file.size,
            tipo,
          },
        });
        ok++;
      } catch (err) {
        fail++;
        toast.error(`Falha em ${file.name}: ${(err as Error).message}`);
      }
    }
    setUploading(false);
    if (ok > 0) toast.success(`${ok} escala(s) enviadas`);
    if (fail === 0 && inputRef.current) inputRef.current.value = "";
    qc.invalidateQueries({ queryKey: ["admin-escalas"] });
  }

  async function baixar(path: string, nome: string) {
    const { data, error } = await supabase.storage
      .from("escalas")
      .createSignedUrl(path, 120, { download: nome });
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  }

  const escalas = data?.escalas ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Escalas</h1>
        <p className="text-sm text-muted-foreground">
          Envie os PDFs das escalas. O sistema extrai automaticamente o ID e disponibiliza sempre a versão mais recente aos usuários.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UploadCloud className="h-4 w-4" /> Enviar escalas</CardTitle>
          <CardDescription>
            Selecione um ou mais PDFs. O nome deve seguir o padrão <code className="rounded bg-muted px-1">DATA_ID_DESCRIÇÃO.pdf</code>
            {" "}(ex: <code className="rounded bg-muted px-1">01JUL26_8585337_DAS 11H00 ÀS 19H00.pdf</code>). Reenviar um arquivo com o mesmo ID substitui a versão exibida pela mais recente automaticamente.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground file:cursor-pointer"
              disabled={uploading}
            />
            {uploading && (
              <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Enviando…
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Escalas disponíveis</CardTitle>
          <CardDescription>Total: {data?.total ?? 0}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex items-center gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por ID ou nome do arquivo"
                className="pl-8"
              />
            </div>
          </div>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Arquivo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Tamanho</TableHead>
                  <TableHead>Enviado em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Carregando…</TableCell></TableRow>
                ) : escalas.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Nenhuma escala enviada ainda.</TableCell></TableRow>
                ) : (
                  escalas.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono">{e.codigo}</TableCell>
                      <TableCell className="max-w-[380px] truncate">
                        <span className="inline-flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          {e.nome_arquivo}
                        </span>
                      </TableCell>
                      <TableCell>{e.tipo ? <Badge variant="secondary">{e.tipo}</Badge> : "—"}</TableCell>
                      <TableCell>{fmtBytes(e.tamanho_bytes)}</TableCell>
                      <TableCell>{fmtDate(e.enviado_em)}</TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex gap-1">
                          <Button size="sm" variant="ghost" onClick={() => baixar(e.storage_path, e.nome_arquivo)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              if (confirm(`Excluir a escala "${e.nome_arquivo}"?`)) excluirMut.mutate(e.id);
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
    </div>
  );
}
