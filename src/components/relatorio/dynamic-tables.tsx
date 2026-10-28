import { getUnidadeSlug } from "@/lib/unidade-slug";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Controller, useFieldArray, type UseFormReturn } from "react-hook-form";

function maskTelefone(raw: string): string {
  const digits = (raw ?? "").replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}
import { AlertTriangle, Bike, Car, Check, CheckCircle2, ChevronDown, ChevronUp, Circle, Pencil, Plus, Search, Star, Trash2, UserPlus, Users, UserX, X } from "lucide-react";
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

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SignaturePad } from "@/components/relatorio/signature-pad";
import { listarSugestoesViatura } from "@/lib/relatorio.functions";
import { DIST_VIATURA_MAX, DIST_EQUIPE_MAX, DIST_LOCAL_MAX, type RelatorioFormData } from "@/lib/relatorio-schema";
import { salvarTelefone, telefoneSalvoPorRe, ultimoTelefoneEncarregado } from "@/lib/telefone-memoria";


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
  comandante?: boolean;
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
  const [confirmarAcao, setConfirmarAcao] = useState<{ tipo: "ausente" | "remover"; index: number } | null>(null);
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

  // Auto-preenche a equipe com as sugestões da escala na primeira vez que elas chegam,
  // desde que ainda não haja integrantes preenchidos (evita duplicação em rascunhos).
  const sugestaoAplicadaRef = useRef<string | null>(null);
  useEffect(() => {
    if (!sugestoes || sugestoes.length === 0) return;
    const chaveSugestoes = sugestoes.map((p) => p.re).join("|");
    if (sugestaoAplicadaRef.current === chaveSugestoes) return;
    const atual = form.getValues("equipe") ?? [];
    const algumPreenchido = atual.some((m) => (m.re || "").trim() || (m.nome || "").trim());
    if (algumPreenchido) {
      sugestaoAplicadaRef.current = chaveSugestoes;
      return;
    }
    sugestaoAplicadaRef.current = chaveSugestoes;
    const novos = sugestoes.map((p) => ({
      posto_graduacao: p.posto_graduacao,
      re: p.re,
      nome: p.nome,
      qra: "",
      telefone: "",
      assinatura_png: "",
      encarregado: p.comandante === true,
      ausente: false,
    }));
    form.setValue("equipe", novos, { shouldDirty: true, shouldValidate: false });

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sugestoes]);

  // Preenche automaticamente o telefone já usado antes neste aparelho (cache local).
  const telefonesAplicadosRef = useRef<Set<string>>(new Set());
  const equipeAssinatura = (equipe ?? [])
    .map((m) => `${(m.re || "").trim()}|${m.encarregado ? "1" : "0"}`)
    .join(",");
  useEffect(() => {
    const lista = form.getValues("equipe") ?? [];
    lista.forEach((m, i) => {
      if (m.ausente) return;
      if ((m.telefone || "").trim()) return;
      const re = (m.re || "").trim();
      const chave = `${i}|${re}|${m.encarregado ? "1" : "0"}`;
      if (telefonesAplicadosRef.current.has(chave)) return;
      const salvo = telefoneSalvoPorRe(re) || (m.encarregado ? ultimoTelefoneEncarregado() : "");
      if (!salvo) return;
      telefonesAplicadosRef.current.add(chave);
      form.setValue(`equipe.${i}.telefone` as const, salvo, {
        shouldDirty: true,
        shouldValidate: false,
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [equipeAssinatura]);

  function memorizarTelefone(index: number) {
    const m = form.getValues(`equipe.${index}` as const);
    if (!m) return;
    salvarTelefone(m.re, m.telefone ?? "", { encarregado: !!m.encarregado });
  }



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
        form.setValue("chefe_escala_nome", "", { shouldDirty: true, shouldValidate: false });
        form.setValue("chefe_escala_posto", "", { shouldDirty: true, shouldValidate: false });
        form.setValue("chefe_escala_assinatura", "", { shouldDirty: true, shouldValidate: false });
        toast.warning(
          "O Encarregado foi marcado como ausente. Selecione outro integrante como Encarregado (Chefe de Escala) antes de continuar.",
          { duration: 7000 },
        );
      }
    }

    // Revalida a linha inteira após mudar o estado.
    form.trigger(`equipe.${index}` as const);
  }

  const jaAdicionados = new Set(
    (equipe ?? []).map((m) => (m.re || "").trim()).filter(Boolean),
  );
  const presentes = (equipe ?? []).filter((m) => !m.ausente);
  const completos = presentes.filter(
    (m) =>
      (m.qra ?? "").trim().length > 0 &&
      (m.telefone ?? "").replace(/\D/g, "").length >= 10 &&
      (m.assinatura_png ?? "").length >= 50,
  ).length;
  const encarregadoDefinido = presentes.some((m) => m.encarregado);
  const sugestoesPendentes = sugestoes.filter((p) => !jaAdicionados.has(p.re.trim()));

  function solicitarAusencia(index: number) {
    const integrante = form.getValues(`equipe.${index}` as const);
    if (integrante?.ausente) {
      alternarAusente(index);
      return;
    }
    const perderaDados =
      !!integrante?.encarregado ||
      !!integrante?.telefone?.trim() ||
      (integrante?.assinatura_png ?? "").length > 50;
    if (perderaDados) setConfirmarAcao({ tipo: "ausente", index });
    else alternarAusente(index);
  }

  function confirmarAcaoPendente() {
    if (!confirmarAcao) return;
    if (confirmarAcao.tipo === "ausente") alternarAusente(confirmarAcao.index);
    else if (fields.length > 1) remove(confirmarAcao.index);
    setConfirmarAcao(null);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Users className="h-4 w-4 text-primary" /> Cadastro dos integrantes
          </div>
          <span className={completos === presentes.length && presentes.length > 0 ? "text-sm font-bold text-success" : "text-sm font-bold text-warning-foreground"}>
            {completos}/{presentes.length} presentes completos
          </span>
        </div>
        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-md border bg-background p-2 text-foreground">
            <span className="font-semibold">1. Encarregado:</span> {encarregadoDefinido ? "definido" : "selecione um"}
          </div>
          <div className="rounded-md border bg-background p-2 text-foreground">
            <span className="font-semibold">2. Dados:</span> QRA e telefone dos presentes
          </div>
          <div className="rounded-md border bg-background p-2 text-foreground">
            <span className="font-semibold">3. Assinatura:</span> cada presente assina na tela
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Quem não compareceu deve ser marcado como <span className="font-semibold text-foreground">Ausente</span>; nesse caso, telefone e assinatura ficam dispensados.
        </p>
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

      {sugestoes.length > 0 ? sugestoesPendentes.length > 0 ? (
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
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-success/35 bg-success/10 p-3 text-sm font-semibold text-success">
          <Check className="h-4 w-4" /> Todos os policiais identificados na escala já foram incluídos.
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
          const nome = equipe?.[index]?.nome ?? "";
          const posto = equipe?.[index]?.posto_graduacao ?? "";
          const re = equipe?.[index]?.re ?? "";
          const qra = equipe?.[index]?.qra ?? "";
          const isVazio = !nome.trim() && !re.trim() && !qra.trim();
          const isOpen = expanded.has(field.id) || hasRowError || isVazio;
          const qraFaltando = !isAusente && !qra.trim();
          const previewNome = nome || (isVazio ? "Novo integrante — preencha abaixo" : "(sem nome)");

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

                {/* Ações — ícone e texto permanecem visíveis também no celular. */}
                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleExpanded(field.id)}
                    className="min-h-11 h-auto flex-col gap-0.5 px-1.5 text-xs w-full sm:h-10 sm:w-auto sm:flex-row sm:gap-2"
                    title={isOpen ? "Recolher" : "Editar todos os campos"}
                  >
                    {isOpen ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        <span>Fechar</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        <span>Editar</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant={isAusente ? "destructive" : "outline"}
                    size="sm"
                    onClick={() => solicitarAusencia(index)}
                    className="min-h-11 h-auto flex-col gap-0.5 px-1.5 text-xs w-full sm:h-10 sm:w-auto sm:flex-row sm:gap-2"
                    title={isAusente ? "Marcar como presente" : "Marcar como ausente"}
                  >
                    <UserX className="h-3.5 w-3.5" />
                    <span>{isAusente ? "AUSENTE" : "Ausente"}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fields.length > 1 && setConfirmarAcao({ tipo: "remover", index })}
                    disabled={fields.length === 1}
                    className="min-h-11 h-auto flex-col gap-0.5 px-1.5 text-xs w-full text-destructive hover:text-destructive hover:bg-destructive/10 sm:h-10 sm:w-auto sm:flex-row sm:gap-2"
                    title="Remover integrante"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remover</span>
                  </Button>
                </div>

              </div>

              {/* Marcar como Encarregado / Chefe de Escala — sempre visível, sem precisar expandir */}
              {!isAusente && (
                <label
                  htmlFor={`encarregado-top-${index}`}
                  className={`flex items-center gap-2 rounded-md border p-2.5 transition cursor-pointer text-sm ${
                    isEncarregado
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-foreground hover:bg-muted/60"
                  }`}
                >
                  <Checkbox
                    id={`encarregado-top-${index}`}
                    checked={isEncarregado}
                    onCheckedChange={(v) => marcarEncarregado(index, v === true)}
                    className="border-primary-foreground data-[state=checked]:bg-primary-foreground data-[state=checked]:text-primary"
                  />
                  <span className="font-medium">
                    Marcar como Encarregado / Chefe de Escala
                  </span>
                </label>
              )}

              {/* QRA (nome de guerra) — sempre visível quando presente. Necessário para a Etapa 6. */}
              {!isAusente && (
              <div className={`space-y-2 rounded-md border p-2.5 ${qraFaltando ? "border-warning/60 bg-warning/10" : "bg-card"}`}>
                  <Label className="text-xs flex items-center gap-1">
                    QRA (nome de guerra) <span className="text-destructive">*</span>
                    {qraFaltando && (
                    <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-warning/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning-foreground">
                        <AlertTriangle className="h-3 w-3" /> Obrigatório
                      </span>
                    )}
                  </Label>
                  {(() => {
                    const tokens = (nome || "")
                      .split(/\s+/)
                      .map((t) => t.trim())
                      .filter((t) => t.length > 0);
                    const selecionados = qraIndicesSelecionados(nome, qra);
                    return tokens.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {tokens.map((t, ti) => {
                          const ativo = selecionados.has(ti);
                          return (
                            <button
                              key={`${t}-${ti}`}
                              type="button"
                              onClick={() => {
                                const prox = new Set(selecionados);
                                if (prox.has(ti)) prox.delete(ti);
                                else prox.add(ti);
                                const novo = tokens
                                  .map((tok, i) => (prox.has(i) ? tok.toUpperCase() : null))
                                  .filter((v): v is string => v !== null)
                                  .join(" ");
                                form.setValue(
                                  `equipe.${index}.qra` as const,
                                  novo,
                                  { shouldDirty: true, shouldValidate: true },
                                );
                              }}
                              className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                                ativo
                                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
                                  : "bg-background hover:bg-primary/5 hover:border-primary/40 active:scale-[0.98]"
                              }`}
                            >
                              {t.toUpperCase()}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Preencha o nome completo acima para escolher o QRA.
                      </p>
                    );
                  })()}
                  {qra.trim().length > 0 && (
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      QRA: {qra}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    Toque em um ou mais nomes para formar o QRA (ex.: DA SILVA). Toque de novo para remover.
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
                    <Controller
                      control={form.control}
                      name={`equipe.${index}.telefone` as const}
                      render={({ field }) => (
                        <Input
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          placeholder="(11) 99999-9999"
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(maskTelefone(e.target.value))}
                          onBlur={() => { field.onBlur(); memorizarTelefone(index); }}
                        />
                      )}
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
                      <Controller
                        control={form.control}
                        name={`equipe.${index}.telefone` as const}
                        render={({ field }) => (
                          <Input
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            placeholder="(11) 99999-9999"
                            disabled={isAusente}
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(maskTelefone(e.target.value))}
                            onBlur={() => { field.onBlur(); memorizarTelefone(index); }}
                          />
                        )}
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
        <p role="alert" className="text-sm font-semibold text-destructive">{errors.message}</p>
      )}
      <AlertDialog open={confirmarAcao !== null} onOpenChange={(open) => { if (!open) setConfirmarAcao(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmarAcao?.tipo === "ausente" ? "Marcar integrante como ausente?" : "Remover integrante?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmarAcao?.tipo === "ausente"
                ? "O telefone e a assinatura serão apagados. Se esta pessoa for o encarregado, será necessário escolher outro integrante."
                : "Os dados e a assinatura deste integrante serão removidos do relatório."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarAcaoPendente} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {confirmarAcao?.tipo === "ausente" ? "Sim, marcar ausente" : "Sim, remover"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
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

// Descobre quais palavras do nome completo compõem o QRA atual (suporta QRA
// composto, ex.: "DA SILVA"). Casa as palavras em sequência, na ordem do nome.
function qraIndicesSelecionados(nome: string, qra: string): Set<number> {
  const tokens = palavrasNome(nome).map((t) => t.toUpperCase());
  const alvo = palavrasNome(qra).map((t) => t.toUpperCase());
  const res = new Set<number>();
  if (alvo.length === 0) return res;
  let i = 0;
  for (const palavra of alvo) {
    let achou = -1;
    for (let j = i; j < tokens.length; j++) {
      if (tokens[j] === palavra) {
        achou = j;
        break;
      }
    }
    if (achou === -1) continue;
    res.add(achou);
    i = achou + 1;
  }
  return res;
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

function linhaDistribuicaoPreenchida(linha: { viatura?: string; equipe?: string; local?: string }): boolean {
  return Boolean(linha.viatura?.trim() || linha.equipe?.trim() || linha.local?.trim());
}

type IntegOpcao = { key: string; posto: string; nome: string; re: string; qra: string };

export function DistribuicaoStep({
  form,
  integrantes = [],
  defaultLocalEmprego,
  opcoesLocalCpp,
  tipoServicoSelecionado = true,
  grupoEscala,
}: {
  form: UseFormReturn<RelatorioFormData>;
  integrantes?: IntegranteMin[];
  defaultLocalEmprego?: string;
  opcoesLocalCpp?: string[];
  tipoServicoSelecionado?: boolean;
  grupoEscala?: string | null;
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
  const modoAtual = distribuicao?.[0]?.tipo_equipe === "MOTOS" ? "MOTOS" : "VIATURA_4_RODAS";
  const sugestaoAplicadaRef = useRef(false);
  const [modoPendente, setModoPendente] = useState<"VIATURA_4_RODAS" | "MOTOS" | null>(null);
  const [gruposSalvos, setGruposSalvos] = useState<Set<string>>(() => new Set());

  function novoGrupoEquipe(): string {
    return crypto.randomUUID();
  }

  function trocarModo(modo: "VIATURA_4_RODAS" | "MOTOS") {
    const atual = form.getValues("distribuicao") ?? [];
    if (modo === "MOTOS") {
      const linhas = atual.flatMap((linha) => {
        const grupo = novoGrupoEquipe();
        const policiais = Array.from(parseEquipeSelection(linha.equipe ?? ""));
        const base = policiais.length > 0 ? policiais : [""];
        while (base.length < 2) base.push("");
        return base.map((policial, index) => ({
          viatura: index === 0 ? linha.viatura ?? "" : "",
          equipe: policial,
          local: linha.local ?? defaultLocalEmprego ?? "",
          tipo_equipe: "MOTOS" as const,
          grupo_equipe: grupo,
        }));
      });
      const grupoInicial = novoGrupoEquipe();
      form.setValue("distribuicao", linhas.length > 0 ? linhas : [
        { viatura: "", equipe: "", local: defaultLocalEmprego ?? "", tipo_equipe: "MOTOS", grupo_equipe: grupoInicial },
        { viatura: "", equipe: "", local: defaultLocalEmprego ?? "", tipo_equipe: "MOTOS", grupo_equipe: grupoInicial },
      ], { shouldDirty: true, shouldValidate: false });
    } else {
      const grupos = new Map<string, typeof atual>();
      atual.forEach((linha, index) => {
        const chave = linha.grupo_equipe ?? `linha-${index}`;
        grupos.set(chave, [...(grupos.get(chave) ?? []), linha]);
      });
      form.setValue("distribuicao", Array.from(grupos.values()).map((linhas) => ({
        viatura: linhas[0]?.viatura ?? "",
        equipe: linhas.map((linha) => linha.equipe).filter(Boolean).join("; "),
        local: linhas[0]?.local ?? "",
        tipo_equipe: "VIATURA_4_RODAS" as const,
        grupo_equipe: null,
      })), { shouldDirty: true, shouldValidate: false });
    }
    setLabelsMap({});
    setGruposSalvos(new Set());
  }

  function solicitarTrocaModo(modo: "VIATURA_4_RODAS" | "MOTOS") {
    if (modo === modoAtual) return;
    const temDados = (form.getValues("distribuicao") ?? []).some(linhaDistribuicaoPreenchida);
    if (temDados) setModoPendente(modo);
    else trocarModo(modo);
  }

  useEffect(() => {
    if (sugestaoAplicadaRef.current || !grupoEscala) return;
    sugestaoAplicadaRef.current = true;
    const atual = form.getValues("distribuicao") ?? [];
    const estaVazio = atual.length === 1 && !atual[0]?.viatura && !atual[0]?.equipe && !atual[0]?.local;
    if (grupoEscala.trim().toUpperCase() === "RPM" && estaVazio) trocarModo("MOTOS");
    // A classificação oficial só sugere o modo uma vez; a escolha posterior é do usuário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupoEscala]);

  useEffect(() => {
    const motos = (distribuicao ?? []).filter((linha) => linha.tipo_equipe === "MOTOS").length;
    const viaturas = (distribuicao ?? []).filter(
      (linha) => linha.tipo_equipe !== "MOTOS" && linhaDistribuicaoPreenchida(linha),
    ).length;
    form.setValue("viaturas_2_rodas", motos, { shouldValidate: false });
    form.setValue("viaturas_4_rodas", viaturas, { shouldValidate: false });
  }, [distribuicao, form]);

  const fetchSugestoes = useServerFn(listarSugestoesViatura);
  const [sugestoesViatura, setSugestoesViatura] = useState<string[]>([]);
  useEffect(() => {
    let ativo = true;
    fetchSugestoes({ data: { unidade_slug: getUnidadeSlug() } })
      .then((r) => { if (ativo) setSugestoesViatura(r?.sugestoes ?? []); })
      .catch(() => { /* silencioso */ });
    return () => { ativo = false; };
  }, [fetchSugestoes]);

  // Mapa por linha: chave-do-integrante -> label salvo (para recuperação e move-entre-equipes)
  const [labelsMap, setLabelsMap] = useState<Record<number, Record<string, string>>>({});
  const [outroLocalIdx, setOutroLocalIdx] = useState<Record<number, boolean>>({});
  const [sheetAberto, setSheetAberto] = useState<number | null>(null);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const opcoesIntegrantes: IntegOpcao[] = useMemo(
    () =>
      (integrantes ?? [])
        .map((m, i) => ({
          key: integranteChaveRe(m, i),
          posto: (m.posto_graduacao ?? "").trim(),
          nome: (m.nome ?? "").trim(),
          re: (m.re ?? "").trim(),
          qra: (m.qra ?? "").trim(),
          ausente: !!m.ausente,
        }))
        .filter((o) => !o.ausente && (o.posto.length > 0 || o.nome.length > 0)),
    [integrantes],
  );

  const semQra = useMemo(
    () => opcoesIntegrantes.filter((o) => o.qra.length === 0),
    [opcoesIntegrantes],
  );

  // Onde cada integrante está atribuído (linha -1 = não atribuído)
  const atribuicaoPorKey = useMemo(() => {
    const m = new Map<string, number>();
    (distribuicao ?? []).forEach((linha, i) => {
      const labels = parseEquipeSelection(linha?.equipe ?? "");
      const mapaLinha = labelsMap[i] ?? {};
      for (const [k, lbl] of Object.entries(mapaLinha)) {
        if (labels.has(lbl)) m.set(k, i);
      }
      for (const label of labels) {
        const match = opcoesIntegrantes.find((o) =>
          formatLabel(o.posto, o.qra).toUpperCase() === label.toUpperCase(),
        );
        if (match) m.set(match.key, i);
      }
    });
    return m;
  }, [distribuicao, labelsMap, opcoesIntegrantes]);

  const totalPolic = opcoesIntegrantes.length;
  const atribuidosCount = atribuicaoPorKey.size;
  const naoAtribuidos = useMemo(
    () => opcoesIntegrantes.filter((o) => !atribuicaoPorKey.has(o.key)),
    [opcoesIntegrantes, atribuicaoPorKey],
  );

  // Rehidrata labelsMap a partir da string salva (compatibilidade com dados antigos)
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
        const labelUpper = label.trim().toUpperCase().replace(/\s+/g, " ");
        const tokens = label.trim().split(/\s+/);
        const qraLbl = tokens[tokens.length - 1] ?? "";
        const postoLbl = tokens.slice(0, -1).join(" ").trim().toUpperCase();
        const disponivel = (o: IntegOpcao) =>
          !Object.prototype.hasOwnProperty.call(mapaLinha, o.key);
        // 1) Rótulo completo (suporta QRA composto, ex.: "SD PM DA SILVA")
        let match = opcoesIntegrantes.find(
          (o) =>
            disponivel(o) &&
            o.qra &&
            formatLabel(o.posto, o.qra).toUpperCase().replace(/\s+/g, " ") === labelUpper,
        );
        // 2) Fallback antigo — QRA de uma palavra só
        if (!match) {
          match = opcoesIntegrantes.find((o) => {
            if (!disponivel(o)) return false;
            const postoOk = o.posto.toUpperCase() === postoLbl;
            const qraOk = o.qra && o.qra.toUpperCase() === qraLbl.toUpperCase();
            const nomeOk = palavrasNome(o.nome).some((p) => p.toUpperCase() === qraLbl.toUpperCase());
            return postoOk && (qraOk || nomeOk);
          });
        }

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

  function removerIntegrante(index: number, integKey: string) {
    const label = labelsMap[index]?.[integKey];
    if (!label) return;
    const atual = form.getValues(`distribuicao.${index}.equipe` as const) ?? "";
    const sel = parseEquipeSelection(atual);
    sel.delete(label);
    setLabelsMap((prev) => {
      const copy = { ...(prev[index] ?? {}) };
      delete copy[integKey];
      return { ...prev, [index]: copy };
    });
    form.setValue(
      `distribuicao.${index}.equipe` as const,
      Array.from(sel).join("; "),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  function adicionarIntegrante(index: number, integ: IntegOpcao) {
    if (!integ.qra) return; // segurança — botão fica desabilitado sem QRA
    const novoLabel = formatLabel(integ.posto, integ.qra);
    const novoLabelsMap: Record<number, Record<string, string>> = { ...labelsMap };

    // Remove de outras equipes (move automático)
    const distSnap = form.getValues("distribuicao") ?? [];
    distSnap.forEach((linha, i) => {
      if (i === index) return;
      const lblOutro = labelsMap[i]?.[integ.key];
      if (!lblOutro) return;
      const selOutro = parseEquipeSelection(linha?.equipe ?? "");
      selOutro.delete(lblOutro);
      const mapOutro = { ...(labelsMap[i] ?? {}) };
      delete mapOutro[integ.key];
      novoLabelsMap[i] = mapOutro;
      form.setValue(
        `distribuicao.${i}.equipe` as const,
        Array.from(selOutro).join("; "),
        { shouldDirty: true, shouldValidate: true },
      );
    });

    // Adiciona nesta
    const atual = form.getValues(`distribuicao.${index}.equipe` as const) ?? "";
    const sel = parseEquipeSelection(atual);
    if (form.getValues(`distribuicao.${index}.tipo_equipe` as const) === "MOTOS") {
      sel.clear();
      novoLabelsMap[index] = {};
    }
    sel.add(novoLabel);
    novoLabelsMap[index] = { ...(novoLabelsMap[index] ?? {}), [integ.key]: novoLabel };
    setLabelsMap(novoLabelsMap);
    form.setValue(
      `distribuicao.${index}.equipe` as const,
      Array.from(sel).join("; "),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  function focarCard(index: number) {
    const el = cardRefs.current[index];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("ring-2", "ring-primary/60");
    setTimeout(() => el.classList.remove("ring-2", "ring-primary/60"), 1400);
  }

  const progressoPct = totalPolic > 0 ? Math.round((atribuidosCount / totalPolic) * 100) : 0;
  const gruposMoto = useMemo(() => {
    const mapa = new Map<string, number[]>();
    (distribuicao ?? []).forEach((linha, index) => {
      if (linha.tipo_equipe !== "MOTOS") return;
      const chave = linha.grupo_equipe ?? `sem-grupo-${index}`;
      mapa.set(chave, [...(mapa.get(chave) ?? []), index]);
    });
    return mapa;
  }, [distribuicao]);
  const numeroGrupoPorIndice = useMemo(() => {
    const mapa = new Map<number, { equipe: number; moto: number; total: number }>();
    Array.from(gruposMoto.values()).forEach((indices, equipe) => {
      indices.forEach((indice, moto) => mapa.set(indice, { equipe: equipe + 1, moto: moto + 1, total: indices.length }));
    });
    return mapa;
  }, [gruposMoto]);

  function adicionarMoto(grupo: string, aposIndice: number) {
    const linhas = form.getValues("distribuicao") ?? [];
    const referencia = linhas[aposIndice];
    const novas = [...linhas];
    novas.splice(aposIndice + 1, 0, {
      viatura: "", equipe: "", local: referencia?.local ?? defaultLocalEmprego ?? "",
      tipo_equipe: "MOTOS", grupo_equipe: grupo,
    });
    form.setValue("distribuicao", novas, { shouldDirty: true, shouldValidate: false });
    setLabelsMap({});
    setGruposSalvos((atuais) => {
      const proximos = new Set(atuais);
      proximos.delete(grupo);
      return proximos;
    });
  }

  function adicionarEquipe() {
    if (modoAtual === "MOTOS") {
      const grupo = novoGrupoEquipe();
      append([
        { viatura: "", equipe: "", local: defaultLocalEmprego ?? "", tipo_equipe: "MOTOS", grupo_equipe: grupo },
        { viatura: "", equipe: "", local: defaultLocalEmprego ?? "", tipo_equipe: "MOTOS", grupo_equipe: grupo },
      ]);
      return;
    }
    append({ viatura: "", equipe: "", local: defaultLocalEmprego ?? "", tipo_equipe: "VIATURA_4_RODAS", grupo_equipe: null });
  }

  function salvarEquipeMoto(grupo: string, numeroEquipe: number) {
    const linhas = form.getValues("distribuicao") ?? [];
    const indices = gruposMoto.get(grupo) ?? [];
    const primeiroIncompleto = indices.find((indice) => {
      const linha = linhas[indice];
      return !(linha?.viatura ?? "").trim() || parseEquipeSelection(linha?.equipe ?? "").size !== 1;
    });
    const local = (linhas[indices[0]]?.local ?? "").trim();
    if (primeiroIncompleto !== undefined || !local) {
      indices.forEach((indice) => {
        void form.trigger(`distribuicao.${indice}` as const);
      });
      toast.error(
        !local
          ? `Selecione o Local de Emprego da Equipe ${numeroEquipe}.`
          : `Preencha o policial e o prefixo de cada moto da Equipe ${numeroEquipe}.`,
      );
      if (primeiroIncompleto !== undefined) focarCard(primeiroIncompleto);
      return;
    }
    const prefixos = new Set<string>();
    const repetido = linhas.find((linha) => {
      if (linha.tipo_equipe !== "MOTOS") return false;
      const prefixo = (linha.viatura ?? "").trim().toUpperCase();
      if (!prefixo) return false;
      if (prefixos.has(prefixo)) return true;
      prefixos.add(prefixo);
      return false;
    });
    if (repetido) {
      void form.trigger("distribuicao");
      toast.error("Há um prefixo de moto repetido. Informe um prefixo diferente.");
      return;
    }
    setGruposSalvos((atuais) => new Set(atuais).add(grupo));
    toast.success(`Equipe ${numeroEquipe} salva.`);
  }

  function excluirEquipeMoto(grupo: string) {
    const restantes = (form.getValues("distribuicao") ?? []).filter((linha) => linha.grupo_equipe !== grupo);
    if (restantes.length === 0) return;
    form.setValue("distribuicao", restantes, { shouldDirty: true, shouldValidate: false });
    setLabelsMap({});
    setGruposSalvos((atuais) => {
      const proximos = new Set(atuais);
      proximos.delete(grupo);
      return proximos;
    });
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-primary/25 bg-card p-3 sm:p-4">
        <Label className="mb-3 block text-sm font-semibold">Como as equipes estão trabalhando?</Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button type="button" variant={modoAtual === "VIATURA_4_RODAS" ? "default" : "outline"} onClick={() => solicitarTrocaModo("VIATURA_4_RODAS")} className="h-auto min-h-16 justify-start whitespace-normal px-3 py-3 text-left">
            <Car className="h-5 w-5 shrink-0" />
            <span><span className="block font-bold">Viatura 4 rodas</span><span className="block text-xs font-normal opacity-85">Uma viatura pode levar vários policiais.</span></span>
          </Button>
          <Button type="button" variant={modoAtual === "MOTOS" ? "default" : "outline"} onClick={() => solicitarTrocaModo("MOTOS")} className="h-auto min-h-16 justify-start whitespace-normal px-3 py-3 text-left">
            <Bike className="h-5 w-5 shrink-0" />
            <span><span className="block font-bold">Motos</span><span className="block text-xs font-normal opacity-85">Cada moto recebe um prefixo e um policial.</span></span>
          </Button>
        </div>
        {grupoEscala?.trim().toUpperCase() === "RPM" && (
          <div className="mt-3 flex items-start gap-2 rounded-md border border-success/35 bg-success/10 p-2.5 text-xs text-foreground">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            <span><strong>Escala RPM identificada:</strong> o modo Motos foi selecionado automaticamente. Você ainda pode trocar para viatura.</span>
          </div>
        )}
      </div>
      {sugestoesViatura.length > 0 && (
        <datalist id={VIATURA_DATALIST_ID}>
          {sugestoesViatura.map((v) => (<option key={v} value={v} />))}
        </datalist>
      )}

      {/* PAINEL DE RESUMO — sticky no topo */}
      <div className="rounded-xl border border-border-strong bg-card px-3 py-3 shadow-sm space-y-2 md:sticky md:top-2 md:z-20 md:bg-card/95 md:backdrop-blur">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">Distribuição das equipes</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              totalPolic > 0 && atribuidosCount === totalPolic
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
            }`}
          >
            {atribuidosCount}/{totalPolic} atribuídos
          </span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full transition-all ${
              totalPolic > 0 && atribuidosCount === totalPolic ? "bg-emerald-500" : "bg-primary"
            }`}
            style={{ width: `${progressoPct}%` }}
          />
        </div>
        {semQra.length > 0 && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/5 px-2.5 py-2 text-xs text-amber-800 dark:text-amber-200">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <div>
                <span className="font-semibold">Falta o QRA</span> em{" "}
                {semQra.length} integrante{semQra.length === 1 ? "" : "s"}. Volte à
                Etapa 2 (Equipe) e preencha o campo <span className="font-semibold">QRA</span>{" "}
                para poder distribuí-los nas equipes.
              </div>
            </div>
          </div>
        )}
        {naoAtribuidos.length > 0 && semQra.length < naoAtribuidos.length && (
          <div className="rounded-md border border-dashed bg-muted/30 px-2.5 py-2 text-xs text-muted-foreground">
            <div className="mb-1 font-medium text-foreground">Ainda não atribuídos:</div>
            <div className="flex flex-wrap gap-1.5">
              {naoAtribuidos.map((o) => (
                <span
                  key={o.key}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                    o.qra ? "bg-background" : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  }`}
                  title={o.qra ? undefined : "Sem QRA — preencha na Etapa 3"}
                >
                  {o.posto} {o.qra || o.nome.split(/\s+/)[0]}
                  {!o.qra && <AlertTriangle className="h-3 w-3" />}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* CARDS POR VIATURA */}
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

          // Integrantes atualmente nesta equipe (na ordem original da Etapa 3)
          const nestaEquipe = opcoesIntegrantes.filter((o) => {
            const lbl = labelsMap[index]?.[o.key];
            return !!lbl && selecionados.has(lbl);
          });
          const infoMoto = numeroGrupoPorIndice.get(index);
          const grupoMoto = distribuicao?.[index]?.grupo_equipe ?? null;
          const indicesGrupo = grupoMoto ? gruposMoto.get(grupoMoto) ?? [] : [];
          const primeiraMotoGrupo = infoMoto && index === indicesGrupo[0];
          const ultimaMotoGrupo = infoMoto && index === indicesGrupo[indicesGrupo.length - 1];
          const grupoSalvo = !!grupoMoto && gruposSalvos.has(grupoMoto);

          if (infoMoto && grupoMoto && grupoSalvo) {
            if (!primeiraMotoGrupo) return null;
            const linhasGrupo = indicesGrupo.map((indice) => distribuicao?.[indice]);
            const localGrupo = linhasGrupo[0]?.local || "Local não informado";
            return (
              <div key={field.id} className="overflow-hidden rounded-lg border-2 border-success/50 bg-success/5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-success/30 bg-success/10 p-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-md bg-success font-bold text-success-foreground">
                      {infoMoto.equipe}
                    </span>
                    <div>
                      <div className="flex items-center gap-2 text-base font-bold text-foreground">
                        Equipe {infoMoto.equipe} <CheckCircle2 className="h-5 w-5 text-success" />
                      </div>
                      <p className="text-xs text-muted-foreground">{linhasGrupo.length} policiais · {linhasGrupo.length} motos · {localGrupo}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setGruposSalvos((atuais) => {
                      const proximos = new Set(atuais);
                      proximos.delete(grupoMoto);
                      return proximos;
                    })}>
                      <Pencil className="mr-2 h-4 w-4" /> Editar equipe
                    </Button>
                    {gruposMoto.size > 1 && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => excluirEquipeMoto(grupoMoto)} className="text-destructive hover:text-destructive" title={`Excluir Equipe ${infoMoto.equipe}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid gap-2 p-3 sm:grid-cols-2">
                  {linhasGrupo.map((linha, motoIndex) => (
                    <div key={`${grupoMoto}-${motoIndex}`} className="rounded-md border bg-background p-2.5 text-sm">
                      <div className="font-bold text-foreground">Moto {motoIndex + 1} · {linha?.viatura}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{linha?.equipe}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          return (
            <div key={field.id} className={infoMoto ? "space-y-0" : undefined}>
              {primeiraMotoGrupo && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-lg border-2 border-b-0 border-primary/45 bg-primary/10 p-4">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-11 min-w-11 items-center justify-center rounded-md bg-primary text-lg font-bold text-primary-foreground">{infoMoto.equipe}</span>
                    <div>
                      <h3 className="text-lg font-bold text-foreground">Equipe {infoMoto.equipe}</h3>
                      <p className="text-xs font-medium text-muted-foreground">Adicione um policial e o prefixo da moto correspondente em cada linha.</p>
                    </div>
                  </div>
                  {gruposMoto.size > 1 && grupoMoto && (
                    <Button type="button" variant="outline" size="sm" onClick={() => excluirEquipeMoto(grupoMoto)} className="text-destructive hover:text-destructive">
                      <Trash2 className="mr-2 h-4 w-4" /> Excluir equipe
                    </Button>
                  )}
                </div>
              )}
              <div
                ref={(el) => { cardRefs.current[index] = el; }}
                className={`border p-3 sm:p-4 bg-card space-y-3 transition ${
                  infoMoto
                    ? `border-x-2 border-primary/45 ${primeiraMotoGrupo ? "border-t" : "border-t-0"} ${ultimaMotoGrupo ? "rounded-b-lg border-b-2" : "border-b"}`
                    : "rounded-xl"
                }`}
              >
              {/* CABEÇALHO */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 px-2 text-primary text-sm font-bold">
                    {infoMoto ? `${infoMoto.equipe}.${infoMoto.moto}` : index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">
                      {infoMoto ? `Policial ${infoMoto.moto} + Moto ${infoMoto.moto}` : `Equipe ${index + 1} — Viatura`}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {selecionados.size} policial{selecionados.size === 1 ? "" : "is"}
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    if (infoMoto && infoMoto.total === 1) return;
                    if (fields.length > 1) { remove(index); setLabelsMap({}); }
                  }}
                  disabled={fields.length === 1 || (!!infoMoto && infoMoto.total === 1)}
                  className="text-destructive hover:text-destructive shrink-0"
                  title={infoMoto ? "Remover este policial e esta moto" : "Remover esta equipe"}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {/* VIATURA + LOCAL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">{infoMoto ? "Prefixo desta moto *" : "Prefixo da viatura"}</Label>
                  <Input
                    list={sugestoesViatura.length > 0 ? VIATURA_DATALIST_ID : undefined}
                    autoComplete="off"
                    placeholder={infoMoto ? "Ex.: M-12345" : "Ex.: I-12345"}
                    maxLength={DIST_VIATURA_MAX}
                    {...form.register(`distribuicao.${index}.viatura` as const)}
                  />
                  {rowErr?.viatura && (
                    <p className="text-xs text-destructive">{rowErr.viatura.message}</p>
                  )}
                </div>

                {(!infoMoto || primeiraMotoGrupo) && <div className="space-y-1.5">
                  <Label className="text-xs">{infoMoto ? `Local de Emprego da Equipe ${infoMoto.equipe} (CPP)` : "Local de Emprego (CPP)"}</Label>
                  {!tipoServicoSelecionado && (
                    <p className="text-xs text-muted-foreground">
                      Selecione o tipo de serviço na Etapa 1.
                    </p>
                  )}
                  <Select
                    value={localSelectValue}
                    onValueChange={(v) => {
                      if (v === "__OUTRO__") {
                        setOutroLocalIdx((p) => ({ ...p, [index]: true }));
                        if (!localEhOutro) {
                          form.setValue(`distribuicao.${index}.local` as const, "", {
                            shouldDirty: true, shouldValidate: true,
                          });
                        }
                      } else {
                        setOutroLocalIdx((p) => ({ ...p, [index]: false }));
                        const alvos = infoMoto && grupoMoto ? indicesGrupo : [index];
                        alvos.forEach((alvo) => form.setValue(`distribuicao.${alvo}.local` as const, v, { shouldDirty: true, shouldValidate: true }));
                      }
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder="Selecione o local" /></SelectTrigger>
                    <SelectContent>
                      {opcoes.map((l) => (<SelectItem key={l} value={l}>{l}</SelectItem>))}
                      <SelectItem value="__OUTRO__">Outro (digitar)</SelectItem>
                    </SelectContent>
                  </Select>
                  {outroModo && (
                    <Input
                      placeholder="Digite o local"
                      autoFocus
                      maxLength={DIST_LOCAL_MAX}
                      value={localAtual}
                      onChange={(e) => {
                        const alvos = infoMoto && grupoMoto ? indicesGrupo : [index];
                        alvos.forEach((alvo) => form.setValue(
                          `distribuicao.${alvo}.local` as const,
                          e.target.value,
                          { shouldDirty: true, shouldValidate: true },
                        ));
                      }}
                    />
                  )}
                  {rowErr?.local && (
                    <p className="text-xs text-destructive">{rowErr.local.message}</p>
                  )}
                </div>}
              </div>

              {/* POLICIAIS DA EQUIPE */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs">{infoMoto ? "Policial desta moto" : "Policiais nesta equipe"}</Label>
                  <span className="text-[11px] text-muted-foreground">
                    {nestaEquipe.length === 0 ? "Nenhum ainda" : `${nestaEquipe.length} atribuído${nestaEquipe.length === 1 ? "" : "s"}`}
                  </span>
                </div>

                {nestaEquipe.length > 0 ? (
                  <ul className="space-y-1.5">
                    {nestaEquipe.map((o) => (
                      <li
                        key={o.key}
                        className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-2"
                      >
                        <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate">
                            {o.posto} <span className="font-bold">{o.qra}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            RE {o.re} · {o.nome}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removerIntegrante(index, o.key)}
                          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          title="Remover desta equipe"
                          aria-label="Remover desta equipe"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-md border border-dashed bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                    Nenhum policial atribuído. Toque em <span className="font-medium">Adicionar policial</span> abaixo.
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSheetAberto(index)}
                  disabled={opcoesIntegrantes.length === 0}
                  className="w-full h-11"
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  {infoMoto ? "Adicionar policial desta moto" : "Adicionar policial"}
                </Button>
                {infoMoto && (
                  <p className="text-center text-xs font-medium text-muted-foreground">
                    Cada moto pode ter exatamente 1 policial. Uma nova escolha substitui a anterior.
                  </p>
                )}

                {opcoesIntegrantes.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center">
                    Preencha a Etapa 2 (Equipe) para escolher policiais aqui.
                  </p>
                )}

                {rowErr?.equipe && (
                  <p className="text-xs text-destructive">{rowErr.equipe.message}</p>
                )}
              </div>
              {ultimaMotoGrupo && grupoMoto && infoMoto && (
                <div className="grid gap-2 border-t pt-3 sm:grid-cols-2">
                  <Button type="button" variant="outline" className="h-11 border-primary/30" onClick={() => adicionarMoto(grupoMoto, index)}>
                    <UserPlus className="mr-2 h-4 w-4" /> Adicionar policial + moto
                  </Button>
                  <Button type="button" className="h-11 font-bold" onClick={() => salvarEquipeMoto(grupoMoto, infoMoto.equipe)}>
                    <Check className="mr-2 h-4 w-4" /> Salvar Equipe {infoMoto.equipe}
                  </Button>
                </div>
              )}
              </div>
            </div>
          );
        })}
      </div>

      <Button
        type="button"
        variant={modoAtual === "MOTOS" ? "default" : "outline"}
        onClick={adicionarEquipe}
        disabled={modoAtual === "MOTOS" && Array.from(gruposMoto.keys()).some((grupo) => !gruposSalvos.has(grupo))}
        className="w-full min-h-12 font-bold"
      >
        <Plus className="h-4 w-4 mr-2" /> {modoAtual === "MOTOS" ? `Criar Equipe ${gruposMoto.size + 1}` : "Criar outra equipe de viatura"}
      </Button>
      {modoAtual === "MOTOS" && Array.from(gruposMoto.keys()).some((grupo) => !gruposSalvos.has(grupo)) && (
        <p className="text-center text-xs font-medium text-muted-foreground">Salve a equipe aberta para criar a próxima.</p>
      )}

      {typeof errors?.message === "string" && (
        <p className="text-xs text-destructive">{errors.message}</p>
      )}

      {/* BOTTOM-SHEET SELETOR */}
      <SeletorPolicialSheet
        aberto={sheetAberto !== null}
        onFechar={() => setSheetAberto(null)}
        equipeIndex={sheetAberto ?? 0}
        modoMoto={sheetAberto !== null && distribuicao?.[sheetAberto]?.tipo_equipe === "MOTOS"}
        tituloAlvo={sheetAberto !== null && numeroGrupoPorIndice.get(sheetAberto)
          ? `Equipe ${numeroGrupoPorIndice.get(sheetAberto)?.equipe} — Moto ${numeroGrupoPorIndice.get(sheetAberto)?.moto}`
          : `Equipe ${(sheetAberto ?? 0) + 1} — Viatura`}
        opcoes={opcoesIntegrantes}
        atribuicaoPorKey={atribuicaoPorKey}
        onSelecionar={(integ) => {
          if (sheetAberto === null) return;
          adicionarIntegrante(sheetAberto, integ);
        }}
        onRemover={(integ) => {
          if (sheetAberto === null) return;
          removerIntegrante(sheetAberto, integ.key);
        }}
        onIrParaEquipe={(i) => focarCard(i)}
      />
      <AlertDialog open={modoPendente !== null} onOpenChange={(open) => { if (!open) setModoPendente(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Trocar o tipo das equipes?</AlertDialogTitle>
            <AlertDialogDescription>
              A distribuição atual será reorganizada para o novo formato. Confira novamente os prefixos e os policiais depois da troca.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter como está</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (modoPendente) trocarModo(modoPendente); setModoPendente(null); }}>
              Trocar e reorganizar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SeletorPolicialSheet({
  aberto,
  onFechar,
  equipeIndex,
  modoMoto,
  tituloAlvo,
  opcoes,
  atribuicaoPorKey,
  onSelecionar,
  onRemover,
  onIrParaEquipe,
}: {
  aberto: boolean;
  onFechar: () => void;
  equipeIndex: number;
  modoMoto: boolean;
  tituloAlvo: string;
  opcoes: IntegOpcao[];
  atribuicaoPorKey: Map<string, number>;
  onSelecionar: (integ: IntegOpcao) => void;
  onRemover: (integ: IntegOpcao) => void;
  onIrParaEquipe: (i: number) => void;
}) {
  const [busca, setBusca] = useState("");

  useEffect(() => {
    if (!aberto) setBusca("");
  }, [aberto]);

  const buscaNorm = busca.trim().toLowerCase();
  const filtrados = useMemo(() => {
    if (!buscaNorm) return opcoes;
    return opcoes.filter((o) => {
      return (
        o.posto.toLowerCase().includes(buscaNorm) ||
        o.nome.toLowerCase().includes(buscaNorm) ||
        o.re.toLowerCase().includes(buscaNorm) ||
        o.qra.toLowerCase().includes(buscaNorm)
      );
    });
  }, [opcoes, buscaNorm]);

  const totalNesta = useMemo(() => {
    let c = 0;
    atribuicaoPorKey.forEach((v) => { if (v === equipeIndex) c++; });
    return c;
  }, [atribuicaoPorKey, equipeIndex]);

  return (
    <Sheet open={aberto} onOpenChange={(v) => { if (!v) onFechar(); }}>
      <SheetContent
        side="bottom"
        className="h-[85svh] p-0 flex flex-col gap-0 rounded-t-2xl"
      >
        <SheetHeader className="px-4 pt-4 pb-3 border-b">
          <SheetTitle className="text-base">
            {tituloAlvo} · Selecionar policial
          </SheetTitle>
          <SheetDescription className="text-xs">
            {modoMoto
              ? "Escolha exatamente um policial para esta moto. Escolher outro substitui o atual."
              : "Toque para marcar ou desmarcar. A viatura pode receber vários policiais."}
            {" "}Se alguém já estiver em outra equipe, será movido para esta.
          </SheetDescription>
          <div className="relative mt-2">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por posto, nome, RE ou QRA..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-9 h-10"
              autoFocus={false}
            />
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {filtrados.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Nenhum policial encontrado.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {filtrados.map((o) => {
                const emLinha = atribuicaoPorKey.get(o.key);
                const nesta = emLinha === equipeIndex;
                const emOutra = emLinha !== undefined && emLinha !== equipeIndex;
                const semQra = !o.qra;
                const desabilitado = semQra;

                return (
                  <li key={o.key}>
                    <button
                      type="button"
                      disabled={desabilitado}
                      onClick={() => {
                        if (nesta) onRemover(o);
                        else onSelecionar(o);
                      }}
                      className={`w-full text-left rounded-lg border px-3 py-2.5 transition ${
                        nesta
                          ? "border-emerald-500/60 bg-emerald-500/15"
                          : semQra
                            ? "border-amber-500/40 bg-amber-500/5 opacity-70 cursor-not-allowed"
                            : emOutra
                              ? "hover:border-primary hover:bg-primary/5 border-primary/30 bg-primary/5"
                              : "hover:border-primary hover:bg-primary/5"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`flex h-5 w-5 shrink-0 items-center justify-center border ${modoMoto ? "rounded-full" : "rounded"} ${nesta ? "border-success bg-success text-success-foreground" : "border-muted-foreground/60 bg-background"}`}>
                          {nesta ? <Check className="h-3.5 w-3.5" /> : modoMoto ? <Circle className="h-2 w-2 fill-transparent" /> : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">
                            {o.posto} <span className="font-bold">{o.qra || "—"}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            RE {o.re} · {o.nome}
                          </div>
                        </div>
                        {emOutra && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              if (emLinha === undefined) return;
                              onFechar();
                              setTimeout(() => onIrParaEquipe(emLinha), 250);
                            }}
                          >
                            Em outra equipe · mover
                          </span>
                        )}
                        {semQra && !nesta && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300 shrink-0">
                            <AlertTriangle className="h-3 w-3" /> Sem QRA
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t px-4 py-3 flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {modoMoto ? `${totalNesta}/1 policial selecionado` : `${totalNesta} selecionado${totalNesta === 1 ? "" : "s"} nesta equipe`}
          </span>
          <Button type="button" onClick={onFechar}>Concluir</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

