import { getUnidadeSlug } from "@/lib/unidade-slug";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
  Siren,
} from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { listarCppsPublico, obterCppPdfUrlPublico } from "@/lib/cpp.functions";

export type CppEscolhido = { id: string; nome: string; grupo: "DEJEM" | "DELEGADA" };

type Item = {
  id: string;
  nome: string;
  hora_inicio: string;
  hora_fim: string;
  tamanho_bytes: number | null;
};

function fmtHora(v: string) {
  const [h, m] = v.split(":");
  return `${h}h${m}`;
}

export function CppPickerButton({
  atual,
  onEscolher,
  viewerOnly = false,
  label = "CPP",
  variant,
  className,
  numeroEscala,
}: {
  atual: CppEscolhido | null;
  onEscolher?: (cpp: CppEscolhido) => void;
  viewerOnly?: boolean;
  label?: string;
  variant?: NonNullable<ButtonProps["variant"]>;
  className?: string;
  numeroEscala?: string;
}) {
  const [open, setOpen] = useState(false);
  const [grupo, setGrupo] = useState<"DEJEM" | "DELEGADA" | null>(null);
  const [itemSel, setItemSel] = useState<Item | null>(null);
  const [carregando, setCarregando] = useState(false);

  const listFn = useServerFn(listarCppsPublico);
  const urlFn = useServerFn(obterCppPdfUrlPublico);

  const { data, isLoading } = useQuery({
    queryKey: ["cpp-publico", getUnidadeSlug(), grupo, numeroEscala ?? ""],
    queryFn: () =>
      listFn({
        data: {
          unidade_slug: getUnidadeSlug(),
          grupo: grupo as "DEJEM" | "DELEGADA",
          ...(numeroEscala ? { numero_escala: numeroEscala } : {}),
        },
      }),
    enabled: !!grupo,
    staleTime: 60_000,
  });
  const itens: Item[] = (data?.itens ?? []) as Item[];

  function reset() {
    setGrupo(null);
    setItemSel(null);
  }

  async function abrirItem(it: Item) {
    setItemSel(it);
  }

  async function baixar() {
    if (!itemSel) return;
    // iOS Safari bloqueia window.open após await — abrimos uma aba imediatamente
    // no clique e depois definimos a URL, garantindo o download/visualização.
    const novaAba = window.open("", "_blank");
    setCarregando(true);
    try {
      const { url } = await urlFn({ data: { id: itemSel.id, unidade_slug: getUnidadeSlug() } });
      if (novaAba && !novaAba.closed) {
        novaAba.location.href = url;
      } else {
        // Fallback: navega na mesma aba (Safari pode ter bloqueado popup)
        window.location.href = url;
      }
    } catch (e) {
      if (novaAba && !novaAba.closed) novaAba.close();
      toast.error((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }


  function usar() {
    if (!itemSel || !grupo) return;
    onEscolher?.({ id: itemSel.id, nome: itemSel.nome, grupo });
    toast.success(`CPP "${itemSel.nome}" selecionado — será usado em Distribuição.`);
    setOpen(false);
    reset();
  }

  const computedVariant = variant ?? (viewerOnly ? "default" : atual ? "default" : "outline");

  return (
    <>
      <Button
        type="button"
        variant={computedVariant}
        size={viewerOnly ? "default" : "sm"}
        onClick={(e) => {
          // iOS Safari às vezes propaga o toque para elementos vizinhos no
          // header (tap-through). Interrompemos aqui para garantir que só o
          // botão CPP receba o clique.
          e.preventDefault();
          e.stopPropagation();
          reset();
          setOpen(true);
        }}
        className={cn(
          "gap-1.5",
          viewerOnly &&
            "min-w-[7.5rem] px-4 font-bold shadow-elevated transition-transform hover:-translate-y-0.5 [&_svg]:size-5",
          className,
        )}
      >
        <BookOpen className={cn("h-4 w-4", viewerOnly && "rounded-sm bg-warning-foreground/10 p-0.5")} />
        <span className="hidden sm:inline">{label}</span>
        <span className="sm:hidden">{label}</span>
        {atual && (
          <Badge variant="secondary" className="ml-1 max-w-[10rem] truncate">
            {atual.nome}
          </Badge>
        )}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) reset();
        }}
      >
        <DialogContent className="flex max-h-[calc(100svh-2rem)] w-[calc(100vw-1.5rem)] max-w-lg flex-col overflow-hidden p-4 sm:p-6">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex flex-wrap items-center gap-2 pr-6 text-base sm:text-lg">
              {itemSel ? (
                <>
                  <FileText className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1 break-words">{itemSel.nome}</span>
                  <Badge variant="outline" className="shrink-0 text-[11px]">
                    {fmtHora(itemSel.hora_inicio)} às {fmtHora(itemSel.hora_fim)}
                  </Badge>
                </>
              ) : grupo ? (
                <>
                  {grupo === "DEJEM" ? <ShieldCheck className="h-5 w-5 shrink-0" /> : <Siren className="h-5 w-5 shrink-0" />}
                  <span className="min-w-0 break-words">CPP {grupo}</span>
                </>
              ) : (
                <>
                  <BookOpen className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 break-words">Selecionar CPP</span>
                </>
              )}
            </DialogTitle>

            {!grupo && (
              <DialogDescription>
                Escolha o grupo do serviço para ver os CPPs disponíveis.
              </DialogDescription>
            )}
            {grupo && !itemSel && (
              <DialogDescription>
                Toque em um item para visualizar o PDF.
              </DialogDescription>
            )}
          </DialogHeader>

          {/* Passo A — escolher grupo */}
          {!grupo && (
            <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto overscroll-contain sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setGrupo("DEJEM")}
                className="group flex items-center gap-3 rounded-lg border p-4 text-left transition hover:border-primary hover:bg-muted/50"
              >
                <div className="rounded-xl bg-muted p-3 group-hover:bg-background">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-semibold">CPP DEJEM</div>
                  <div className="text-xs text-muted-foreground">
                    CPPs relacionados ao serviço DEJEM.
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setGrupo("DELEGADA")}
                className="group flex items-center gap-3 rounded-lg border p-4 text-left transition hover:border-primary hover:bg-muted/50"
              >
                <div className="rounded-xl bg-muted p-3 group-hover:bg-background">
                  <Siren className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-semibold">CPP DELEGADA</div>
                  <div className="text-xs text-muted-foreground">
                    CPPs relacionados ao serviço DELEGADA.
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Passo B — listar itens do grupo */}
          {grupo && !itemSel && (
            <div className="flex min-h-0 flex-1 flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setGrupo(null)}
                className="-ml-2 shrink-0 self-start"
              >
                <ArrowLeft className="mr-1 h-4 w-4" /> Trocar grupo
              </Button>
              {isLoading ? (
                <div className="py-10 text-center text-muted-foreground">
                  <Loader2 className="inline h-4 w-4 animate-spin" /> Carregando…
                </div>
              ) : itens.length === 0 ? (
                <div className="py-10 text-center text-muted-foreground">
                  Nenhum CPP cadastrado ainda neste grupo.
                </div>
              ) : (
                <div className="grid min-h-0 flex-1 gap-2 overflow-y-auto overscroll-contain pb-2 pr-1">

                  {itens.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => abrirItem(it)}
                      disabled={carregando}
                      className="flex flex-col gap-2 rounded-md border p-3 text-left transition hover:border-primary hover:bg-muted/50 disabled:opacity-60 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 break-words font-medium">{it.nome}</span>
                        {atual?.id === it.id && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                        )}
                      </div>
                      <Badge variant="outline" className="w-fit shrink-0 text-[11px]">
                        {fmtHora(it.hora_inicio)} às {fmtHora(it.hora_fim)}
                      </Badge>
                    </button>
                  ))}

                </div>
              )}
            </div>
          )}

          {/* Passo C — ações sobre o item (sem abrir PDF na tela) */}
          {itemSel && (
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setItemSel(null)}
                className="-ml-2"
              >
                <ArrowLeft className="mr-1 h-4 w-4" /> Voltar à lista
              </Button>
              <div className="rounded-md border p-4">
                <div className="flex items-start gap-3">
                  <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{itemSel.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      Vigência {fmtHora(itemSel.hora_inicio)} às {fmtHora(itemSel.hora_fim)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  Baixe o PDF para consultar as orientações deste CPP no aparelho.
                  O Local de Emprego de cada equipe é selecionado na Etapa 6.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={baixar}
                  disabled={carregando}
                  className="w-full"
                >
                  {carregando ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-1 h-4 w-4" />
                  )}
                  Baixar PDF
                </Button>
                {!viewerOnly && (
                  <Button type="button" onClick={usar} className="w-full">
                    <CheckCircle2 className="mr-1 h-4 w-4" /> Usar este CPP
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
