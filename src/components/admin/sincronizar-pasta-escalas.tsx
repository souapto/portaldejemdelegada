import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FolderSync } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseCodigoDoNomeArquivo } from "@/lib/escalas.functions";
import {
  classificarArquivoPasta, escolherPasta, listarPdfsDaPasta, pastaSuportada,
  type EscalaExistente, type SituacaoArquivoPasta,
} from "@/lib/pasta-sincronizacao";

type Tipo = "DEJEM" | "DELEGADA";
type Item = { file: File; situacao: SituacaoArquivoPasta; tipo: Tipo; grupo: string };
const DELEGADA = "__delegada__";

export function SincronizarPastaEscalas(props: {
  existentes: EscalaExistente[];
  grupos: { id: string; nome: string }[];
  semGrupo: string;
  enviar: (tipo: Tipo, file: File, grupo: string) => Promise<void>;
}) {
  const [escolhendo, setEscolhendo] = useState(false);
  const [origem, setOrigem] = useState<string>(props.semGrupo);
  const [nomePasta, setNomePasta] = useState("");
  const [fila, setFila] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [enviados, setEnviados] = useState(0);
  const [suportado, setSuportado] = useState(false);
  useEffect(() => setSuportado(pastaSuportada()), []);
  if (!suportado) return null;

  async function abrir() {
    const dir = await escolherPasta("read");
    if (!dir) return;
    setEscolhendo(false);
    setNomePasta(dir.name);
    const pdfs = await listarPdfsDaPasta(dir);
    const tipoPasta: Tipo = origem === DELEGADA ? "DELEGADA" : "DEJEM";
    const grupoPasta = origem === DELEGADA ? props.semGrupo : origem;
    const itens = pdfs
      .map((file) => ({ file, situacao: classificarArquivoPasta(file.name, parseCodigoDoNomeArquivo(file.name), props.existentes), tipo: tipoPasta, grupo: grupoPasta }))
      .filter((i) => i.situacao !== "cadastrada");
    if (itens.length === 0) { toast.success(`Pasta "${dir.name}": nenhuma escala nova ou atualizada.`); return; }
    setFila(itens); setIdx(0); setEnviados(0);
  }

  const atual = fila[idx];
  function proximo() {
    if (idx + 1 >= fila.length) { toast.success(`Conferência concluída: ${enviados} escala(s) liberada(s).`); setFila([]); }
    else setIdx(idx + 1);
  }
  async function confirmar() {
    if (!atual) return;
    setEnviando(true);
    try { await props.enviar(atual.tipo, atual.file, atual.grupo); setEnviados((n) => n + 1); } finally { setEnviando(false); }
    proximo();
  }
  function setTipo(tipo: Tipo) { setFila((f) => f.map((it, i) => (i === idx ? { ...it, tipo } : it))); }
  function setGrupo(grupo: string) { setFila((f) => f.map((it, i) => (i === idx ? { ...it, grupo } : it))); }
  const nomeOrigem = origem === DELEGADA ? "Delegada" : origem === props.semGrupo ? "DEJEM sem grupo" : `DEJEM · ${props.grupos.find((g) => g.id === origem)?.nome ?? ""}`;

  return (
    <>
      <Button variant="outline" size="lg" onClick={() => setEscolhendo(true)}>
        <FolderSync className="h-4 w-4 mr-2" />
        Verificar pasta de escalas
      </Button>
      <Dialog open={escolhendo} onOpenChange={setEscolhendo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>De qual grupo é esta pasta?</DialogTitle>
            <DialogDescription>Cada grupo DEJEM tem sua própria pasta. Escolha o grupo e depois a pasta correspondente no computador.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Grupo da pasta</Label>
              <Select value={origem} onValueChange={setOrigem}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {props.grupos.map((g) => <SelectItem key={g.id} value={g.id}>DEJEM · {g.nome}</SelectItem>)}
                  <SelectItem value={props.semGrupo}>DEJEM sem grupo</SelectItem>
                  <SelectItem value={DELEGADA}>Delegada</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEscolhendo(false)}>Cancelar</Button>
              <Button size="lg" onClick={abrir}>Escolher pasta</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!atual && !enviando} onOpenChange={(o) => { if (!o) setFila([]); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conferir escala {idx + 1} de {fila.length}</DialogTitle>
            <DialogDescription>Pasta "{nomePasta}" ({nomeOrigem}). Confira e clique em Confirmar para liberar aos policiais, ou Pular.</DialogDescription>
          </DialogHeader>
          {atual && (
            <div className="space-y-4">
              <div className="rounded-md border border-border/60 bg-muted/40 p-3">
                <p className="break-all font-medium">{atual.file.name}</p>
                <Badge className="mt-2" variant={atual.situacao === "nova" ? "default" : "secondary"}>
                  {atual.situacao === "nova" ? "Escala nova" : "Atualização de escala existente"}
                </Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Tipo</Label>
                  <Select value={atual.tipo} onValueChange={(v) => setTipo(v as Tipo)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DEJEM">DEJEM</SelectItem>
                      <SelectItem value="DELEGADA">Delegada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {atual.tipo === "DEJEM" && (
                  <div className="space-y-1">
                    <Label>Grupo</Label>
                    <Select value={atual.grupo} onValueChange={setGrupo}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={props.semGrupo}>Sem grupo</SelectItem>
                        {props.grupos.map((g) => <SelectItem key={g.id} value={g.id}>{g.nome}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={proximo}>Pular</Button>
                <Button size="lg" onClick={confirmar}>Confirmar</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
