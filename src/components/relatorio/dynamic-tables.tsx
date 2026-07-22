import { useEffect, useMemo, useRef, useState } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Pencil, Plus, Search, Star, Trash2, UserPlus, Users, UserX, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { SignaturePad } from "@/components/relatorio/signature-pad";
import { listarSugestoesViatura } from "@/lib/relatorio.functions";
import { DIST_VIATURA_MAX, DIST_EQUIPE_MAX, DIST_LOCAL_MAX, type RelatorioFormData } from "@/lib/relatorio-schema";


const VIATURA_DATALIST_ID = "viatura-sugestoes";


const GRADUACOES_PMESP = [
  "Sd PM",
  "Cb PM",
  "3º Sgt PM",
  "2º Sgt PM",
  "1º Sgt PM",
  "Sub Ten PM",
  "Asp Of PM",
  "2º Ten PM",
  "1º Ten PM",
  "Cap PM",
  "Maj PM",
  "Ten Cel PM",
  "Cel PM",
];


export type SugestaoPolicial = {
  posto_graduacao: string;
  re: string;
  nome: string;
};

function preserveScroll(fn: () => void) {
  const y = typeof window !== "undefined" ? window.scrollY : 0;
  fn();
  if (typeof window !== "undefined") {
    requestAnimationFrame(() => window.scrollTo({ top: y }));
    setTimeout(() => window.scrollTo({ top: y }), 60);
  }
}

export function EquipeStep({
  form,
  sugestoes = [],
  escalaBaixada = false,
}: {
  form: UseFormReturn<RelatorioFormData>;
  sugestoes?: SugestaoPolicial[];
  escalaBaixada?: boolean;
}) {
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "equipe" });
  const errors = form.formState.errors.equipe;
  const equipe = form.watch("equipe");
  const totalAusentes = (equipe ?? []).filter((m) => m.ausente).length;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [pendingExpandNew, setPendingExpandNew] = useState(false);
  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const openExpanded = (id: string) =>
    setExpanded((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));

  useEffect(() => {
    if (pendingExpandNew && fields.length > 0) {
      const lastId = fields[fields.length - 1].id;
      setExpanded((prev) => (prev.has(lastId) ? prev : new Set(prev).add(lastId)));
      setPendingExpandNew(false);
    }
  }, [pendingExpandNew, fields]);

  function adicionarDaEscala(p: SugestaoPolicial) {
    preserveScroll(() => {
      const first = equipe?.[0];
      const primeiraVazia =
        fields.length === 1 && first && !first.re?.trim() && !first.nome?.trim();
      if (primeiraVazia) {
        form.setValue("equipe.0.posto_graduacao", p.posto_graduacao, { shouldDirty: true });
        form.setValue("equipe.0.re", p.re, { shouldDirty: true });
        form.setValue("equipe.0.nome", p.nome, { shouldDirty: true });
      } else {
        append({
          posto_graduacao: p.posto_graduacao,
          re: p.re,
          nome: p.nome,
          qra: "",
          telefone: "",
          assinatura_png: "",
          encarregado: false,
          ausente: false,
        });
      }
    });
  }

  function marcarEncarregado(index: number, checked: boolean) {
    const lista = form.getValues("equipe") ?? [];
    lista.forEach((_, i) => {
      form.setValue(`equipe.${i}.encarregado` as const, checked && i === index, {
        shouldDirty: true,
      });
    });
    if (checked) {
      sincronizarChefeSeEncarregado(index, { encarregado: true });
    }
    const fid = fields[index]?.id;
    if (checked && fid) openExpanded(fid);
  }

  function sincronizarChefeSeEncarregado(index: number, patch: Partial<RelatorioFormData["equipe"][number]> = {}) {
    const atual = form.getValues(`equipe.${index}` as const);
    const m = { ...atual, ...patch };
    if (!m?.encarregado || m.ausente) return;
    if (m.posto_graduacao) {
      form.setValue("chefe_escala_posto", m.posto_graduacao, { shouldDirty: true, shouldValidate: false });
      form.clearErrors("chefe_escala_posto");
    }
    if (m.nome) {
      form.setValue("chefe_escala_nome", m.nome, { shouldDirty: true, shouldValidate: false });
      form.clearErrors("chefe_escala_nome");
    }
    if (m.assinatura_png && m.assinatura_png.length > 50) {
      form.setValue("chefe_escala_assinatura", m.assinatura_png, { shouldDirty: true, shouldValidate: false });
      form.clearErrors("chefe_escala_assinatura");
    }
  }

  function alternarAusente(index: number) {
    const atual = !!form.getValues(`equipe.${index}.ausente` as const);
    const novo = !atual;
    form.setValue(`equipe.${index}.ausente` as const, novo, {
      shouldDirty: true,
      shouldValidate: true,
    });
    if (novo) {
      // Ao marcar como ausente: limpa dados que não se aplicam e remove condição de encarregado.
      form.setValue(`equipe.${index}.telefone` as const, "", { shouldDirty: true });
      form.setValue(`equipe.${index}.assinatura_png` as const, "", { shouldDirty: true });
      if (form.getValues(`equipe.${index}.encarregado` as const)) {
        form.setValue(`equipe.${index}.encarregado` as const, false, { shouldDirty: true });
      }
    }
    // Revalida a linha inteira após mudar o estado.
    form.trigger(`equipe.${index}` as const);
  }

  const jaAdicionados = new Set(
    (equipe ?? []).map((m) => (m.re || "").trim()).filter(Boolean),
  );

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs text-muted-foreground">
        Cada integrante deve <span className="font-medium text-foreground">assinar na tela</span>{" "}
        e ter <span className="font-medium text-foreground">telefone informado</span>. Marque{" "}
        <span className="font-medium text-foreground">Encarregado da escala</span> em quem
        comanda a equipe — os dados dele serão usados no bloco do Chefe de Escala.
        Se algum policial <span className="font-medium text-foreground">não compareceu</span>,
        toque em <span className="font-medium text-foreground">AUSENTE</span> — telefone e
        assinatura ficam dispensados.
      </div>

      {totalAusentes > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            {totalAusentes === 1
              ? "1 integrante marcado como ausente."
              : `${totalAusentes} integrantes marcados como ausentes.`}{" "}
            Na próxima etapa <span className="font-semibold">(Histórico)</span> informe o número
            do <span className="font-semibold">Processo SEI</span> da parte confeccionada.
          </span>
        </div>
      )}

      {sugestoes.length > 0 ? (
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Sugestões da escala</span>
            <span className="text-xs text-muted-foreground">
              (toque para adicionar — tudo editável)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sugestoes.map((p) => {
              const usado = jaAdicionados.has(p.re.trim());
              return (
                <button
                  key={`${p.re}-${p.nome}`}
                  type="button"
                  onClick={() => !usado && adicionarDaEscala(p)}
                  aria-pressed={usado}
                  className={`group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                    usado
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 cursor-default"
                      : "bg-background hover:bg-primary/5 hover:border-primary/40 active:scale-[0.98]"
                  }`}
                  title={usado ? "Já adicionado à equipe" : "Adicionar à equipe"}
                >
                  {usado ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5 text-primary" />
                  )}
                  <span className="font-medium">{p.posto_graduacao}</span>
                  <span className="text-muted-foreground">{p.re}</span>
                  <span>{p.nome}</span>
                  {usado && (
                    <span className="ml-1 rounded-full bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      Adicionado
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : escalaBaixada ? (
        <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-foreground">Sugestões da escala indisponíveis</span>
          </div>
          Não foi possível ler automaticamente a lista de policiais deste PDF
          (pode ser uma escala digitalizada/escaneada, sem texto pesquisável).
          Preencha os integrantes manualmente abaixo — os dados estão no PDF que você acabou de baixar.
        </div>
      ) : (
        <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
          Para receber sugestões automáticas dos policiais, volte ao início e informe o
          ID da escala (a opção &quot;Continuar sem baixar&quot; pula a leitura da escala).
        </div>
      )}

      <div className="space-y-3">
        {fields.map((field, index) => {
          const rowErr = errors?.[index];
          const currentSig = equipe?.[index]?.assinatura_png ?? "";
          const isEncarregado = !!equipe?.[index]?.encarregado;
          const isAusente = !!equipe?.[index]?.ausente;
          const hasRowError = !!rowErr;
          const isOpen = expanded.has(field.id) || hasRowError;
          const posto = equipe?.[index]?.posto_graduacao ?? "";
          const re = equipe?.[index]?.re ?? "";
          const nome = equipe?.[index]?.nome ?? "";
          const qra = equipe?.[index]?.qra ?? "";
          const qraFaltando = !isAusente && !qra.trim();
          const previewNome = nome || "(sem nome)";
          const previewMeta = [posto, re, qra && `QRA: ${qra}`].filter((s) => s && String(s).trim().length > 0).join(" · ");
          return (
            <div
              key={field.id}
              className={`rounded-xl border p-3 sm:p-4 bg-card space-y-3 ${
                isAusente
                  ? "border-destructive/50 border-dashed bg-destructive/5"
                  : isEncarregado
                  ? "border-primary/60 ring-2 ring-primary/20"
                  : ""
              }`}
            >
              {/* Cabeçalho responsivo: em mobile o nome ocupa a linha inteira e as ações vão abaixo */}
              <div className="space-y-2">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
                  <span
                    className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-2 text-xs font-bold ${
                      isAusente
                        ? "bg-destructive/15 text-destructive"
                        : isEncarregado
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                    aria-label={`Integrante ${index + 1}`}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm sm:text-base font-semibold text-foreground">
                      {previewNome}
                    </div>
                    {previewMeta && (
                      <div className="truncate text-[11px] sm:text-xs text-muted-foreground">
                        {previewMeta}
                      </div>
                    )}
                  </div>
                </div>

                {(isEncarregado || isAusente || hasRowError) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isEncarregado && !isAusente && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        <Star className="h-3 w-3 fill-primary" /> Encarregado
                      </span>
                    )}
                    {isAusente && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-destructive">
                        <UserX className="h-3 w-3" /> Ausente
                      </span>
                    )}
                    {hasRowError && !isAusente && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-destructive">
                        <AlertTriangle className="h-3 w-3" /> Preencher
                      </span>
                    )}
                  </div>
                )}

                {/* Ações — grid 3 colunas no mobile, inline no desktop */}
                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleExpanded(field.id)}
                    className="h-9 text-xs w-full sm:w-auto"
                    title={isOpen ? "Recolher" : "Editar todos os campos"}
                  >
                    {isOpen ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5 sm:mr-1" />
                        <span className="hidden sm:inline">Fechar</span>
                        <span className="ml-1 sm:hidden">Fechar</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5 sm:mr-1" />
                        <span className="ml-1 sm:ml-0">Editar</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant={isAusente ? "destructive" : "outline"}
                    size="sm"
                    onClick={() => alternarAusente(index)}
                    className="h-9 text-xs w-full sm:w-auto"
                    title={isAusente ? "Marcar como presente" : "Marcar como ausente"}
                  >
                    <UserX className="h-3.5 w-3.5 sm:mr-1" />
                    <span className="ml-1 sm:ml-0 truncate">
                      {isAusente ? "AUSENTE" : "Ausente?"}
                    </span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fields.length > 1 && remove(index)}
                    disabled={fields.length === 1}
                    className="h-9 text-xs w-full sm:w-auto text-destructive hover:text-destructive hover:bg-destructive/10"
                    title="Remover integrante"
                  >
                    <Trash2 className="h-3.5 w-3.5 sm:mr-1" />
                    <span className="ml-1 sm:ml-0 sm:inline">Remover</span>
                  </Button>
                </div>
              </div>

              {/* Marcar como Encarregado / Chefe de Escala — sempre visível, sem precisar expandir */}
              {!isAusente && (
                <label
                  htmlFor={`encarregado-top-${index}`}
                  className={`flex items-center gap-2 rounded-md border p-2 transition cursor-pointer ${
                    isEncarregado ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                  }`}
                >
                  <Checkbox
                    id={`encarregado-top-${index}`}
                    checked={isEncarregado}
                    onCheckedChange={(v) => marcarEncarregado(index, v === true)}
                  />
                  <span className="text-sm">
                    Marcar como <span className="font-medium">Encarregado / Chefe de Escala</span>
                  </span>
                </label>
              )}

              {/* QRA (nome de guerra) — sempre visível quando presente. Necessário para a Etapa 6. */}
              {!isAusente && (
                <div className={`space-y-1.5 rounded-md border p-2.5 ${qraFaltando ? "border-amber-500/60 bg-amber-500/5" : "bg-muted/30"}`}>
                  <Label htmlFor={`qra-${index}`} className="text-xs flex items-center gap-1">
                    QRA (nome de guerra) <span className="text-destructive">*</span>
                    {qraFaltando && (
                      <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" /> Obrigatório
                      </span>
                    )}
                  </Label>
                  <Input
                    id={`qra-${index}`}
                    placeholder="ex.: SILVA"
                    maxLength={20}
                    value={qra}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase();
                      form.setValue(`equipe.${index}.qra` as const, v, { shouldDirty: true, shouldValidate: true });
                    }}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Como o policial é chamado (não precisa ser o último sobrenome). Usado na Etapa 6.
                  </p>
                  {(rowErr as any)?.qra && (
                    <p className="text-xs text-destructive">{(rowErr as any).qra.message}</p>
                  )}
                </div>
              )}

              {/* Telefone e assinatura sempre acessíveis (sem expandir) */}
              {!isOpen && !isAusente && (
                <div className="space-y-3 rounded-md border bg-muted/30 p-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Telefone (DDD + telefone) <span className="text-destructive">*</span></Label>
                    <Input
                      type="tel"
                      inputMode="tel"
                      placeholder="(11) 99999-9999"
                      {...form.register(`equipe.${index}.telefone` as const)}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
                        let formatted = digits;
                        if (digits.length <= 2) {
                          formatted = digits;
                        } else if (digits.length <= 6) {
                          formatted = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
                        } else if (digits.length <= 10) {
                          formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
                        } else {
                          formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
                        }
                        form.setValue(`equipe.${index}.telefone` as const, formatted, {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                      }}
                    />
                    {(rowErr as any)?.telefone && (
                      <p className="text-xs text-destructive">{(rowErr as any).telefone.message}</p>
                    )}
                  </div>
                  <div>
                    <SignaturePad
                      label="Assinatura do integrante *"
                      helperText="Obrigatória — peça ao integrante para assinar aqui"
                      value={currentSig}
                      onChange={(v) => {
                        form.setValue(`equipe.${index}.assinatura_png` as const, v, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                        sincronizarChefeSeEncarregado(index, { assinatura_png: v });
                      }}
                    />
                    {(rowErr as any)?.assinatura_png && (
                      <p className="text-xs text-destructive mt-1">{(rowErr as any).assinatura_png.message}</p>
                    )}
                  </div>
                </div>
              )}

              {!isOpen && isAusente && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
                  Telefone e assinatura dispensados para este integrante. Não esqueça de informar o
                  <span className="font-semibold"> Processo SEI</span> na etapa Histórico.
                </div>
              )}

              {isOpen && (
                <>
                  {isAusente && (
                    <div className="rounded-md border border-destructive/30 bg-destructive/10 p-2 text-xs text-destructive">
                      Telefone e assinatura ficam dispensados para este integrante. Não esqueça de
                      informar o <span className="font-semibold">Processo SEI</span> na etapa Histórico.
                    </div>
                  )}




                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Posto/Graduação</Label>
                      {(() => {
                        const current = equipe?.[index]?.posto_graduacao ?? "";
                        const inList = GRADUACOES_PMESP.includes(current);
                        return (
                          <Select
                            value={current}
                            onValueChange={(v) => {
                              form.setValue(`equipe.${index}.posto_graduacao` as const, v, {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                              sincronizarChefeSeEncarregado(index, { posto_graduacao: v });
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Selecione a graduação" />
                            </SelectTrigger>
                            <SelectContent>
                              {!inList && current && (
                                <SelectItem value={current}>{current}</SelectItem>
                              )}
                              {GRADUACOES_PMESP.map((g) => (
                                <SelectItem key={g} value={g}>
                                  {g}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      })()}
                      {rowErr?.posto_graduacao && (
                        <p className="text-xs text-destructive">{rowErr.posto_graduacao.message}</p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label>RE</Label>
                      <Input {...form.register(`equipe.${index}.re` as const)} />
                      {rowErr?.re && <p className="text-xs text-destructive">{rowErr.re.message}</p>}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Nome Completo</Label>
                      <Input
                        {...form.register(`equipe.${index}.nome` as const)}
                        onChange={(e) => {
                          const nomeAtual = e.target.value;
                          form.setValue(`equipe.${index}.nome` as const, nomeAtual, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          sincronizarChefeSeEncarregado(index, { nome: nomeAtual });
                        }}
                      />
                      {rowErr?.nome && (
                        <p className="text-xs text-destructive">{rowErr.nome.message}</p>
                      )}
                    </div>
                    <div className={`space-y-1.5 sm:col-span-2 ${isAusente ? "opacity-50" : ""}`}>
                      <Label>
                        Telefone (DDD + telefone){" "}
                        {isAusente ? (
                          <span className="text-muted-foreground text-xs">(dispensado — ausente)</span>
                        ) : (
                          <span className="text-destructive">*</span>
                        )}
                      </Label>
                      <Input
                        type="tel"
                        inputMode="tel"
                        placeholder="(11) 99999-9999"
                        disabled={isAusente}
                        {...form.register(`equipe.${index}.telefone` as const)}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
                          let formatted = digits;
                          if (digits.length <= 2) {
                            formatted = digits;
                          } else if (digits.length <= 6) {
                            formatted = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
                          } else if (digits.length <= 10) {
                            formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
                          } else {
                            formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
                          }
                          form.setValue(`equipe.${index}.telefone` as const, formatted, {
                            shouldValidate: true,
                            shouldDirty: true,
                          });
                        }}
                      />
                      {!isAusente && (
                        <p className="text-xs text-muted-foreground">Informe o DDD seguido do número (ex: 11 999999999).</p>
                      )}
                      {!isAusente && rowErr?.telefone && (
                        <p className="text-xs text-destructive">{rowErr.telefone.message}</p>
                      )}
                    </div>
                    <div className={`sm:col-span-2 ${isAusente ? "opacity-50 pointer-events-none select-none" : ""}`}>
                      <SignaturePad
                        label={
                          isAusente
                            ? "Assinatura do integrante (dispensada — ausente)"
                            : "Assinatura do integrante *"
                        }
                        helperText={
                          isAusente
                            ? "Não é necessário assinar quando o integrante está ausente."
                            : "Obrigatória — peça ao integrante para assinar aqui"
                        }
                        value={currentSig}
                        onChange={(v) => {
                          form.setValue(`equipe.${index}.assinatura_png` as const, v, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                          sincronizarChefeSeEncarregado(index, { assinatura_png: v });
                        }}
                      />
                      {!isAusente && rowErr?.assinatura_png && (
                        <p className="text-xs text-destructive mt-1">
                          {rowErr.assinatura_png.message}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setPendingExpandNew(true);
          append({
            posto_graduacao: "",
            re: "",
            nome: "",
            qra: "",
            telefone: "",
            assinatura_png: "",
            encarregado: false,
            ausente: false,
          });
        }}
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" /> Adicionar Integrante
      </Button>
      {typeof errors?.message === "string" && (
        <p className="text-xs text-destructive">{errors.message}</p>
      )}
    </div>
  );
}


const LOCAIS_CPP_FALLBACK = Array.from({ length: 10 }, (_, i) => `CPP-${i + 1}`);

const CONECTIVOS_QRA = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);

type IntegranteMin = {
  posto_graduacao?: string;
  nome?: string;
  re?: string;
  qra?: string;
  ausente?: boolean;
};


function integranteChaveRe(m: IntegranteMin, idxFallback: number): string {
  const re = (m.re ?? "").trim();
  return re.length > 0 ? re : `__idx_${idxFallback}`;
}

function palavrasNome(nome: string): string[] {
  return (nome ?? "")
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

function ultimaPalavraSignificativa(nome: string): string {
  const partes = palavrasNome(nome);
  for (let i = partes.length - 1; i >= 0; i--) {
    if (!CONECTIVOS_QRA.has(partes[i].toUpperCase())) return partes[i];
  }
  return partes[partes.length - 1] ?? "";
}

function formatLabel(posto: string, qra: string): string {
  return [posto.trim(), qra.trim()].filter(Boolean).join(" ").trim();
}

function parseEquipeSelection(value: string): Set<string> {
  return new Set(
    (value ?? "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function DistribuicaoStep({
  form,
  integrantes = [],
  defaultLocalEmprego,
  opcoesLocalCpp,
  tipoServicoSelecionado = true,
}: {
  form: UseFormReturn<RelatorioFormData>;
  integrantes?: IntegranteMin[];
  defaultLocalEmprego?: string;
  opcoesLocalCpp?: string[];
  tipoServicoSelecionado?: boolean;
}) {
  const opcoes = opcoesLocalCpp && opcoesLocalCpp.length > 0
    ? opcoesLocalCpp
    : LOCAIS_CPP_FALLBACK;
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "distribuicao",
  });
  const errors = form.formState.errors.distribuicao;
  const distribuicao = form.watch("distribuicao");

  // Sugestões de viaturas usadas em relatórios anteriores.
  const fetchSugestoes = useServerFn(listarSugestoesViatura);
  const [sugestoesViatura, setSugestoesViatura] = useState<string[]>([]);
  useEffect(() => {
    let ativo = true;
    fetchSugestoes()
      .then((r) => {
        if (ativo) setSugestoesViatura(r?.sugestoes ?? []);
      })
      .catch(() => {
        /* silencioso — sugestões são um "nice-to-have" */
      });
    return () => {
      ativo = false;
    };
  }, [fetchSugestoes]);

  // Mapa: distIndex -> (chaveIntegrante -> rótulo atual "POSTO QRA")
  // Serve para reabrir o popover conhecendo qual palavra foi escolhida.
  const [labelsMap, setLabelsMap] = useState<Record<number, Record<string, string>>>({});
  const [openPopover, setOpenPopover] = useState<string | null>(null);
  const [outroLocalIdx, setOutroLocalIdx] = useState<Record<number, boolean>>({});

  const opcoesIntegrantes = useMemo(
    () =>
      (integrantes ?? [])
        .map((m, i) => ({
          key: integranteChaveRe(m, i),
          posto: (m.posto_graduacao ?? "").trim(),
          nome: (m.nome ?? "").trim(),
          re: (m.re ?? "").trim(),
          ausente: !!m.ausente,
        }))
        .filter((o) => !o.ausente && (o.posto.length > 0 || o.nome.length > 0)),
    [integrantes],
  );

  // Para cada linha, quais keys de integrantes já estão em OUTRAS linhas.
  // Usa labelsMap (autoritativo do que o usuário escolheu) para saber a que integrante
  // cada label pertence, cruzando com a string atual salva em `equipe`.
  const keysUsadasEmOutras = useMemo(() => {
    const usoPorLinha: Record<number, { key: string; equipeIndex: number }[]> = {};
    (distribuicao ?? []).forEach((linha, i) => {
      const labels = parseEquipeSelection(linha?.equipe ?? "");
      const mapaLinha = labelsMap[i] ?? {};
      const registros: { key: string; equipeIndex: number }[] = [];
      for (const [k, lbl] of Object.entries(mapaLinha)) {
        if (labels.has(lbl)) registros.push({ key: k, equipeIndex: i });
      }
      usoPorLinha[i] = registros;
    });
    const outras: Record<number, Map<string, number>> = {};
    const rows = (distribuicao ?? []).length;
    for (let i = 0; i < rows; i++) {
      const m = new Map<string, number>();
      for (let j = 0; j < rows; j++) {
        if (j === i) continue;
        for (const r of usoPorLinha[j] ?? []) m.set(r.key, j);
      }
      outras[i] = m;
    }
    return outras;
  }, [distribuicao, labelsMap]);

  // Rehidrata `labelsMap` a partir da string salva em `distribuicao[i].equipe`.
  // Sem isso, ao trocar de aba e voltar, o mapa fica vazio e os chips perdem
  // o estado "selecionado" (embora o valor continue salvo no formulário).
  useEffect(() => {
    if (opcoesIntegrantes.length === 0) return;
    const linhas = distribuicao ?? [];
    const proximo: Record<number, Record<string, string>> = { ...labelsMap };
    let mudou = false;
    linhas.forEach((linha, i) => {
      const labels = parseEquipeSelection(linha?.equipe ?? "");
      if (labels.size === 0) return;
      const mapaLinha = { ...(proximo[i] ?? {}) };
      const jaMapeados = new Set(Object.values(mapaLinha));
      for (const label of labels) {
        if (jaMapeados.has(label)) continue;
        const tokens = label.trim().split(/\s+/);
        const qra = tokens[tokens.length - 1] ?? "";
        const postoLabel = tokens.slice(0, -1).join(" ").trim().toUpperCase();
        const match = opcoesIntegrantes.find((o) => {
          if (Object.prototype.hasOwnProperty.call(mapaLinha, o.key)) return false;
          const postoOk = (o.posto ?? "").trim().toUpperCase() === postoLabel;
          const nomeOk = palavrasNome(o.nome).some(
            (p) => p.toUpperCase() === qra.toUpperCase(),
          );
          return postoOk && nomeOk;
        });
        if (match) {
          mapaLinha[match.key] = label;
          jaMapeados.add(label);
        }
      }
      if (Object.keys(mapaLinha).length !== Object.keys(proximo[i] ?? {}).length) {
        proximo[i] = mapaLinha;
        mudou = true;
      }
    });
    if (mudou) setLabelsMap(proximo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opcoesIntegrantes, distribuicao]);





  function removerRotulo(index: number, label: string) {
    const atual = distribuicao?.[index]?.equipe ?? "";
    const sel = parseEquipeSelection(atual);
    sel.delete(label);
    // remove do mapa também
    setLabelsMap((prev) => {
      const copy = { ...(prev[index] ?? {}) };
      for (const [k, v] of Object.entries(copy)) {
        if (v === label) delete copy[k];
      }
      return { ...prev, [index]: copy };
    });
    // reconstrói na ordem original dos integrantes
    const ordered = opcoesIntegrantes
      .map((o) => labelsMap[index]?.[o.key])
      .filter((l): l is string => !!l && sel.has(l));
    const livres = Array.from(sel).filter(
      (l) => !opcoesIntegrantes.some((o) => labelsMap[index]?.[o.key] === l),
    );
    form.setValue(
      `distribuicao.${index}.equipe` as const,
      [...ordered, ...livres].join("; "),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  function confirmarQra(index: number, integ: { key: string; posto: string; nome: string }, qra: string) {
    const novoLabel = formatLabel(integ.posto, qra);
    const antigoLabel = labelsMap[index]?.[integ.key];

    // 1) Remove esse integrante de QUALQUER outra equipe onde já esteja selecionado
    //    — permite "mover" o policial entre equipes com um único clique.
    const distSnap = form.getValues("distribuicao") ?? [];
    const novoLabelsMap: Record<number, Record<string, string>> = { ...labelsMap };
    distSnap.forEach((linha, i) => {
      if (i === index) return;
      const lblOutro = labelsMap[i]?.[integ.key];
      if (!lblOutro) return;
      const selOutro = parseEquipeSelection(linha?.equipe ?? "");
      selOutro.delete(lblOutro);
      const mapOutro = { ...(labelsMap[i] ?? {}) };
      delete mapOutro[integ.key];
      novoLabelsMap[i] = mapOutro;
      const orderedOutro = opcoesIntegrantes
        .map((o) => mapOutro[o.key])
        .filter((l): l is string => !!l && selOutro.has(l));
      const livresOutro = Array.from(selOutro).filter((l) => !orderedOutro.includes(l));
      form.setValue(
        `distribuicao.${i}.equipe` as const,
        [...orderedOutro, ...livresOutro].join("; "),
        { shouldDirty: true, shouldValidate: true },
      );
    });

    // 2) Adiciona/atualiza nesta equipe
    const atual = form.getValues(`distribuicao.${index}.equipe` as const) ?? "";
    const sel = parseEquipeSelection(atual);
    if (antigoLabel) sel.delete(antigoLabel);
    sel.add(novoLabel);
    const novoMapaIndex = { ...(novoLabelsMap[index] ?? {}), [integ.key]: novoLabel };
    novoLabelsMap[index] = novoMapaIndex;
    setLabelsMap(novoLabelsMap);
    const ordered = opcoesIntegrantes
      .map((o) => (o.key === integ.key ? novoLabel : novoMapaIndex[o.key]))
      .filter((l): l is string => !!l && sel.has(l));
    const livres = Array.from(sel).filter((l) => !ordered.includes(l));
    form.setValue(
      `distribuicao.${index}.equipe` as const,
      [...ordered, ...livres].join("; "),
      { shouldDirty: true, shouldValidate: true },
    );
    setOpenPopover(null);
  }



  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-sm text-foreground/90">
        <span className="font-semibold text-primary">Instrução:</span> selecione os
        policiais que compõem cada viatura e o CPP.
      </div>
      {sugestoesViatura.length > 0 && (
        <datalist id={VIATURA_DATALIST_ID}>
          {sugestoesViatura.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      )}
      <div className="space-y-3">
        {fields.map((field, index) => {
          const rowErr = errors?.[index];
          const equipeStr = distribuicao?.[index]?.equipe ?? "";
          const selecionados = parseEquipeSelection(equipeStr);
          const localAtual = distribuicao?.[index]?.local ?? "";
          const localEhOutro = localAtual.length > 0 && !opcoes.includes(localAtual);
          const outroModo = outroLocalIdx[index] === true || localEhOutro;
          const localSelectValue = outroModo
            ? "__OUTRO__"
            : localAtual.length === 0
              ? ""
              : localAtual;

          return (
            <div key={field.id} className="rounded-lg border p-3 bg-card space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">Equipe {index + 1}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      selecionados.size > 0
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-muted-foreground/30 bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    <Users className="h-3 w-3" />
                    {selecionados.size} policial{selecionados.size === 1 ? "" : "is"}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => fields.length > 1 && remove(index)}
                  disabled={fields.length === 1}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Viatura</Label>
                  <Input
                    list={sugestoesViatura.length > 0 ? VIATURA_DATALIST_ID : undefined}
                    autoComplete="off"
                    placeholder="Ex.: M-12345"
                    maxLength={DIST_VIATURA_MAX}
                    {...form.register(`distribuicao.${index}.viatura` as const)}
                  />
                  {rowErr?.viatura && (
                    <p className="text-xs text-destructive">{rowErr.viatura.message}</p>
                  )}
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Equipe (policiais)</Label>
                    <span className="text-[11px] text-muted-foreground">
                      Toque para adicionar/remover · verde = nesta equipe
                    </span>
                  </div>
                  {opcoesIntegrantes.length > 0 ? (
                    <>
                      <div className="rounded-md border border-dashed bg-muted/20 p-2">
                        <div className="flex flex-wrap gap-2">
                          {opcoesIntegrantes.map((integ) => {
                            const labelAtivo = labelsMap[index]?.[integ.key];
                            const ativo = !!labelAtivo && selecionados.has(labelAtivo);
                            const popKey = `${index}:${integ.key}`;
                            const isOpen = openPopover === popKey;
                            const emOutra = keysUsadasEmOutras[index]?.get(integ.key);
                            const dicaEmOutra =
                              !ativo && emOutra !== undefined
                                ? `Na Equipe ${emOutra + 1} — clique para mover`
                                : undefined;
                            return (
                              <IntegrantePickerChip
                                key={integ.key}
                                integ={integ}
                                ativo={ativo}
                                labelAtivo={labelAtivo}
                                open={isOpen}
                                onOpenChange={(v) => setOpenPopover(v ? popKey : null)}
                                onRemover={() => labelAtivo && removerRotulo(index, labelAtivo)}
                                onConfirmar={(qra) => confirmarQra(index, integ, qra)}
                                desabilitado={false}
                                motivoDesabilitado={dicaEmOutra}
                              />
                            );
                          })}
                        </div>
                      </div>
                      {selecionados.size > 0 && (
                        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                          <span className="font-medium">Nesta equipe:</span>{" "}
                          {Array.from(selecionados).join(" · ")}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <Input maxLength={DIST_EQUIPE_MAX} {...form.register(`distribuicao.${index}.equipe` as const)} />
                      <p className="text-xs text-muted-foreground">
                        Nenhum integrante disponível — preencha a Etapa 3 (Equipe) para
                        selecionar aqui.
                      </p>
                    </>
                  )}
                  {rowErr?.equipe && (
                    <p className="text-xs text-destructive">{rowErr.equipe.message}</p>
                  )}
                </div>


                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Local de Emprego</Label>
                  {!tipoServicoSelecionado && (
                    <p className="text-xs text-muted-foreground">
                      Selecione o tipo de serviço na Etapa 1 para ver as opções de CPP.
                    </p>
                  )}
                  <Select
                    value={localSelectValue}
                    onValueChange={(v) => {
                      if (v === "__OUTRO__") {
                        setOutroLocalIdx((p) => ({ ...p, [index]: true }));
                        if (!localEhOutro) {
                          form.setValue(`distribuicao.${index}.local` as const, "", {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                        }
                      } else {
                        setOutroLocalIdx((p) => ({ ...p, [index]: false }));
                        form.setValue(`distribuicao.${index}.local` as const, v, {
                          shouldDirty: true,
                          shouldValidate: true,
                        });
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o local" />
                    </SelectTrigger>
                    <SelectContent>
                      {opcoes.map((l) => (
                        <SelectItem key={l} value={l}>
                          {l}
                        </SelectItem>
                      ))}
                      <SelectItem value="__OUTRO__">Outro (digitar)</SelectItem>
                    </SelectContent>
                  </Select>
                  {outroModo && (
                    <Input
                      placeholder="Digite o local (ex.: CPP-11, Base X, etc.)"
                      autoFocus
                      maxLength={DIST_LOCAL_MAX}
                      value={localAtual}
                      onChange={(e) =>
                        form.setValue(
                          `distribuicao.${index}.local` as const,
                          e.target.value,
                          { shouldDirty: true, shouldValidate: true },
                        )
                      }
                    />
                  )}

                  {rowErr?.local && (
                    <p className="text-xs text-destructive">{rowErr.local.message}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={() => append({ viatura: "", equipe: "", local: defaultLocalEmprego ?? "" })}
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" /> Adicionar Equipe
      </Button>
      {typeof errors?.message === "string" && (
        <p className="text-xs text-destructive">{errors.message}</p>
      )}
    </div>
  );
}

type IntegOpcao = { key: string; posto: string; nome: string; re: string };

function IntegrantePickerChip({
  integ,
  ativo,
  labelAtivo,
  open,
  onOpenChange,
  onRemover,
  onConfirmar,
  desabilitado = false,
  motivoDesabilitado,
}: {
  integ: IntegOpcao;
  ativo: boolean;
  labelAtivo?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemover: () => void;
  onConfirmar: (qra: string) => void;
  desabilitado?: boolean;
  motivoDesabilitado?: string;
}) {
  const palavras = useMemo(() => palavrasNome(integ.nome), [integ.nome]);
  const defaultQra = useMemo(() => {
    if (labelAtivo) {
      // extrai a última palavra do rótulo "POSTO QRA"
      const tail = labelAtivo.trim().split(/\s+/).pop() ?? "";
      if (tail && palavras.some((p) => p.toUpperCase() === tail.toUpperCase())) return tail;
    }
    return ultimaPalavraSignificativa(integ.nome);
  }, [labelAtivo, integ.nome, palavras]);

  const [escolhida, setEscolhida] = useState<string>(defaultQra);
  useEffect(() => {
    if (open) setEscolhida(defaultQra);
  }, [open, defaultQra]);

  const rotuloExibido = ativo && labelAtivo
    ? labelAtivo
    : formatLabel(integ.posto, integ.nome);

  return (
    <div className="inline-flex items-stretch">
      <button
        type="button"
        disabled={desabilitado}
        onClick={() => {
          if (desabilitado) return;
          if (ativo) onRemover();
          else onOpenChange(true);
        }}
        aria-pressed={ativo}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
          desabilitado
            ? "border-dashed border-muted-foreground/40 bg-muted/40 text-muted-foreground cursor-not-allowed opacity-70"
            : ativo
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 shadow-sm shadow-emerald-500/20 ring-1 ring-emerald-500/30 dark:text-emerald-300"
              : "bg-background hover:bg-primary/5 hover:border-primary/40"
        } ${ativo ? "rounded-r-none border-r-0" : ""}`}
        title={
          desabilitado
            ? motivoDesabilitado ?? "Já está em outra equipe"
            : ativo
              ? "Remover da equipe"
              : "Adicionar à equipe"
        }
      >
        {desabilitado ? (
          <UserX className="h-3.5 w-3.5" />
        ) : ativo ? (
          <Check className="h-3.5 w-3.5" />
        ) : (
          <UserPlus className="h-3.5 w-3.5 text-muted-foreground" />
        )}
        <span>{rotuloExibido}</span>
        {desabilitado && motivoDesabilitado && (
          <span className="ml-1 rounded bg-muted-foreground/10 px-1 py-0.5 text-[10px] uppercase tracking-wide">
            {motivoDesabilitado}
          </span>
        )}
      </button>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          {ativo ? (
            <button
              type="button"
              className="inline-flex items-center rounded-r-full border border-emerald-500 bg-emerald-500/15 px-2 text-emerald-700 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25 dark:text-emerald-300"
              title="Editar QRA"
              onClick={(e) => {
                e.stopPropagation();
                onOpenChange(true);
              }}
            >
              <Pencil className="h-3 w-3" />
            </button>
          ) : (
            <span className="sr-only" />
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-3 space-y-3">
          <div>
            <p className="text-xs text-muted-foreground">Selecione o QRA</p>
            <p className="text-sm font-medium truncate" title={integ.nome}>
              {integ.posto} {integ.nome}
            </p>
          </div>
          {palavras.length === 0 ? (
            <p className="text-xs text-destructive">Nome vazio — preencha na Etapa 3.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {palavras.map((p, i) => {
                const isConectivo = CONECTIVOS_QRA.has(p.toUpperCase());
                const selecionado = escolhida.toUpperCase() === p.toUpperCase();
                return (
                  <button
                    key={`${p}-${i}`}
                    type="button"
                    onClick={() => setEscolhida(p)}
                    className={`rounded-md border px-2 py-1 text-xs transition ${
                      selecionado
                        ? "border-primary bg-primary text-primary-foreground"
                        : isConectivo
                          ? "border-dashed text-muted-foreground hover:border-primary/40"
                          : "hover:border-primary/40 hover:bg-primary/5"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          )}
          <div className="rounded-md border bg-muted/40 px-2 py-1.5 text-xs">
            Ficará como:{" "}
            <span className="font-semibold">
              {formatLabel(integ.posto, escolhida)}
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!escolhida.trim()}
              onClick={() => onConfirmar(escolhida.trim())}
            >
              {ativo ? "Salvar QRA" : "Adicionar"}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
