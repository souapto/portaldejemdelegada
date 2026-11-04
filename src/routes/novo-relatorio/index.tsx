import { mostrarErroSuporte } from "@/components/suporte-erro";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, BookOpen, FileText, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { limparGraduacaoRelatorio } from "@/lib/posto-graduacao";
import { policiaisSemEquipe } from "@/lib/policiais-sem-equipe";
import logo7bc from "@/assets/logo-7bc.png.asset.json";

import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

import { StepIndicator } from "@/components/relatorio/step-indicator";
import { DistribuicaoStep, EquipeStep } from "@/components/relatorio/dynamic-tables";
import { SignaturePad } from "@/components/relatorio/signature-pad";
import { PdfInlineViewer } from "@/components/relatorio/pdf-inline-viewer";
import { AnexarEscalaOpcional } from "@/components/relatorio/anexar-escala";
import { supabase } from "@/integrations/supabase/client";
import { TutorialButton } from "@/components/tutorial/tutorial-dialog";
import { CppPickerButton } from "@/components/relatorio/cpp-picker";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { buscarEscalaPorCodigo, extrairPoliciaisDaEscala, extrairPoliciaisDeUpload, localizarEscalaEmOutraUnidade } from "@/lib/escalas.functions";
import type { SugestaoPolicial } from "@/components/relatorio/dynamic-tables";
import { listarCppLocaisPublico } from "@/lib/cpp-locais.functions";
import { listarDejemSubtiposAtivos } from "@/lib/dejem-subtipos.functions";
import { salvarRascunho, descartarRascunho, iniciarOuAssumirRascunho, verificarPosse } from "@/lib/rascunho.functions";
import { getDeviceId } from "@/lib/device-id";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { useUnidade, UNIDADE_QUERY_KEY } from "@/hooks/use-unidade";
import { getUnidadeSlug, setUnidadeSlug } from "@/lib/unidade-slug";
import { useQueryClient } from "@tanstack/react-query";

import {
  defaultRelatorio,
  relatorioSchema,
  step1Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
  stepMapaSchema,
  STORAGE_KEY as BASE_STORAGE_KEY,
  HISTORICO_MAX,
  OBSERVACOES_MAX,
  PROCESSO_SEI_MAX,
  type RelatorioFormData,
} from "@/lib/relatorio-schema";


export const Route = createFileRoute("/novo-relatorio/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Novo Relatório | Portal DEJEM e Delegada" },
      { name: "description", content: "Preencha o relatório de serviço usando o ID da escala." },
      { property: "og:title", content: "Novo Relatório | Portal DEJEM e Delegada" },
      { property: "og:description", content: "Preencha o relatório de serviço usando o ID da escala." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NovoRelatorio,
});

const STEP_LABELS = [
  "Identificação",
  "Equipe",
  "Histórico",
  "Observações",
  "Distribuição",
  "Mapa Força",
  "Revisão",
];

const STEP_SCHEMAS = [
  step1Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
  stepMapaSchema,
];

const STEP_FIELDS: Array<(keyof RelatorioFormData)[]> = [
  ["tipo_servico", "dejem_subtipo", "numero_escala", "opm", "data_servico", "hora_inicio", "hora_termino"],
  ["equipe"],
  ["historico", "processo_sei"],
  ["observacoes"],
  ["distribuicao"],
  ["mapa_forca", "protocolo_resultado", "sicoordop_indisponivel", "historico"],
];


const CAMPO_LABELS: Record<string, string> = {
  tipo_servico: "Tipo de serviço",
  dejem_subtipo: "Subtipo DEJEM",
  numero_escala: "ID da escala",
  opm: "OPM",
  data_servico: "Data do serviço",
  hora_inicio: "Hora de início",
  hora_termino: "Hora de término",
  oficiais: "Oficiais",
  pracas: "Praças",
  viaturas_4_rodas: "Viaturas 4 rodas",
  viaturas_2_rodas: "Viaturas 2 rodas",
  equipe: "Equipe",
  historico: "Histórico do serviço",
  processo_sei: "Processo SEI",
  observacoes: "Observações",
  distribuicao: "Distribuição",
  mapa_forca: "Mapa Força SICOORDOP",
  protocolo_resultado: "Protocolo de resultado",
  sicoordop_indisponivel: "SICOORDOP indisponível",
  chefe_escala_posto: "Posto do Chefe de Escala",
  chefe_escala_nome: "Nome do Chefe de Escala",
  chefe_escala_assinatura: "Assinatura do Chefe de Escala",
};

function rotularCampo(path: (string | number)[]): string {
  const raiz = String(path[0] ?? "");
  const base = CAMPO_LABELS[raiz] ?? raiz;
  if (raiz === "equipe" && typeof path[1] === "number") {
    const idx = (path[1] as number) + 1;
    const sub = path[2] ? ` – ${String(path[2])}` : "";
    return `${base} #${idx}${sub}`;
  }
  if (raiz === "distribuicao" && typeof path[1] === "number") {
    const idx = (path[1] as number) + 1;
    const sub = path[2] ? ` – ${String(path[2])}` : "";
    return `Equipe #${idx}${sub}`;
  }
  return base;
}

function etapaDoCampo(campo: string): number {
  for (let i = 0; i < STEP_FIELDS.length; i++) {
    if ((STEP_FIELDS[i] as string[]).includes(campo)) return i;
  }
  // Assinatura do chefe é coletada junto com a Equipe (etapa 2).
  if (campo.startsWith("chefe_escala")) return 1;
  return 0;
}



const TUTORIAL_STEPS = [
  { number: 1, text: "Digite seu RE e o ID. O serviço e os policiais serão identificados automaticamente." },
  { number: 2, text: "Confira a equipe, escolha o encarregado e colete as assinaturas no mesmo aparelho." },
  { number: 3, text: "Monte as equipes. Em RPM, salve cada grupo de motos antes de criar o próximo." },
  { number: 4, text: "Revise o PDF unificado e envie somente após o encerramento do serviço." },
];


function TutorialBanner() {
  return (
    <div className="mb-6 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-primary grid h-8 w-8 place-items-center shrink-0 text-primary-foreground">
          <BookOpen className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h2 className="text-sm sm:text-base font-semibold text-foreground">Como enviar seu relatório</h2>
          <ol className="mt-3 grid gap-2 text-sm text-foreground">
            {TUTORIAL_STEPS.map((item) => (
              <li key={item.number} className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {item.number}
                </span>
                <span className="leading-relaxed">{item.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function normalizeRe(re: string): string {
  // Remove tudo que não for dígito e descarta o dígito verificador (se houver),
  // permitindo casar "123456", "123456-0" e "1234560" como o mesmo RE.
  const digits = (re || "").replace(/\D/g, "");
  if (digits.length >= 7) return digits.slice(0, digits.length - 1);
  return digits;
}


function ResponsavelBanner({
  re,
  sugestoes,
  extras,
  posseAviso,
  onDismissAviso,
}: {
  re: string;
  sugestoes: SugestaoPolicial[];
  extras?: SugestaoPolicial[];
  posseAviso: string | null;
  onDismissAviso: () => void;
}) {
  const reNorm = normalizeRe(re);
  const match = useMemo(() => {
    if (!reNorm) return null;
    const all = [...sugestoes, ...(extras ?? [])];
    return all.find((s) => normalizeRe(s.re) === reNorm) ?? null;
  }, [reNorm, sugestoes, extras]);
  return (
    <div className="mb-4 space-y-2">
      {re ? (
        <div
          className={`rounded-lg border p-3 text-sm flex items-start gap-2 ${
            match
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100"
              : "border-primary/20 bg-primary/5"
          }`}
        >
          <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="flex-1 leading-snug">
            {match ? (
              <>
                <span className="font-medium">
                  Responsável identificado na escala:
                </span>{" "}
                {match.posto_graduacao} {match.nome} — RE {match.re}
              </>
            ) : (
              <>
                <span className="font-medium">Responsável:</span> RE {re.trim()}{" "}
                <span className="text-muted-foreground">
                  (não identificado entre os integrantes desta escala — o preenchimento continua permitido)
                </span>
              </>
            )}
          </div>
        </div>
      ) : null}
      {posseAviso ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
          <div className="flex-1 leading-snug">{posseAviso}</div>
          <button
            type="button"
            onClick={onDismissAviso}
            className="text-xs underline underline-offset-2 text-muted-foreground hover:text-foreground"
          >
            entendi
          </button>
        </div>
      ) : null}
    </div>
  );
}


function chaveRascunhoLocal() { return `${BASE_STORAGE_KEY}:${getUnidadeSlug() ?? "padrao"}`; }

function loadDraft(): RelatorioFormData {
  if (typeof window === "undefined") return defaultRelatorio;
  try {
    const raw = localStorage.getItem(chaveRascunhoLocal());
    if (!raw) return defaultRelatorio;
    const parsed = JSON.parse(raw);
    return { ...defaultRelatorio, ...parsed };
  } catch {
    return defaultRelatorio;
  }
}

function NovoRelatorio() {
  const STORAGE_KEY = chaveRascunhoLocal();
  const navigate = useNavigate();
  const { data: unidade, error: unidadeError } = useUnidade();
  const queryClient = useQueryClient();

  const logoUrl = unidade?.logo_url || logo7bc.url;
  const portalTitle = unidade?.nome_portal || "Portal DEJEM/Delegada";
  const unitShort = unidade?.nome_unidade_curto || "7º BC";
  const [started, setStarted] = useState(false);
  const [escalaId, setEscalaId] = useState("");
  const [reResponsavel, setReResponsavel] = useState("");
  const [reHistorico, setReHistorico] = useState<string[]>([]);
  const [escalaHistorico, setEscalaHistorico] = useState<string[]>([]);
  useEffect(() => {
    try {
      setReHistorico(JSON.parse(localStorage.getItem(`${BASE_STORAGE_KEY}:${getUnidadeSlug() ?? "padrao"}:hist_re`) || "[]"));
      setEscalaHistorico(JSON.parse(localStorage.getItem(`${BASE_STORAGE_KEY}:${getUnidadeSlug() ?? "padrao"}:hist_escala`) || "[]"));
    } catch { /* ignore */ }
  }, []);

  // Auto-retomada: ao recarregar, se o mesmo aparelho já iniciou um rascunho
  // (RE + número da escala + device_id salvos no localStorage), retoma
  // automaticamente sem exigir que o usuário digite RE e ID novamente.
  const autoResumeTentadoRef = useRef(false);
  useEffect(() => {
    if (autoResumeTentadoRef.current) return;
    if (started) return;
    autoResumeTentadoRef.current = true;
    // O sistema acabou de encaminhar o policial para o batalhão dono da escala:
    // o ID vem da URL e não deve ser trocado por um rascunho de outra escala.
    try {
      if (new URLSearchParams(window.location.search).get("escala")) return;
    } catch { /* ignore */ }
    try {
      const savedDevice = localStorage.getItem(`${STORAGE_KEY}:device`);
      const savedRe = localStorage.getItem(`${STORAGE_KEY}:re`);
      const raw = localStorage.getItem(chaveRascunhoLocal());
      if (!savedDevice || savedDevice !== deviceId || !savedRe || !raw) return;
      const local = JSON.parse(raw) as Partial<RelatorioFormData>;
      const numeroEscala = (local.numero_escala || "").trim();
      if (!numeroEscala) return;
      setReResponsavel(savedRe);
      setEscalaId(numeroEscala);
      form.setValue("numero_escala", numeroEscala, { shouldValidate: false });
      void (async () => {
        const resp = await iniciarPosseFn({
          data: { unidade_slug: getUnidadeSlug(), numero_escala: numeroEscala, re: savedRe, device_id: deviceId },
        }).catch(() => null);
        if (!resp) return;
        if (resp.status === "enviado" || resp.status === "bloqueado") return;
        if (resp.status === "retomado" && resp.rascunho) {
          const payload = {
            ...defaultRelatorio,
            ...(resp.rascunho.payload as Partial<RelatorioFormData>),
          };
          payload.numero_escala = numeroEscala;
          // "retomado" = ninguém tomou posse no meio do caminho. Preserva as
          // assinaturas do localStorage deste aparelho.
          if (typeof local.chefe_escala_assinatura === "string" && local.chefe_escala_assinatura.length > 50) {
            payload.chefe_escala_assinatura = local.chefe_escala_assinatura;
          }
          const assMap = new Map<string, string>();
          for (const m of local.equipe ?? []) {
            if (m?.re && typeof m.assinatura_png === "string" && m.assinatura_png.length > 50) {
              assMap.set(m.re, m.assinatura_png);
            }
          }
          if (assMap.size > 0) {
            payload.equipe = (payload.equipe ?? []).map((m) => {
              const sig = m.re ? assMap.get(m.re) : undefined;
              return sig ? { ...m, assinatura_png: sig } : m;
            });
          }
          form.reset(limparGraduacaoRelatorio(payload));
          const etapa = Math.min(Math.max(0, resp.rascunho.etapa ?? 0), STEP_LABELS.length - 1);
          setStep(etapa);
          setMaxReached(etapa);
          setStarted(true);
          void carregarSugestoesEscala(numeroEscala);
          toast.success("Continuando de onde você parou ✓");
          return;
        }
        // "novo" ou "posse_trocada": usa o payload local para preservar progresso.
        // Se posse foi trocada, apaga assinaturas locais para não ressuscitarem.
        let savedStep = 0;
        let savedMax = 0;
        try {
          const p = JSON.parse(localStorage.getItem(`${STORAGE_KEY}:progress`) || "{}") as {
            step?: number; maxReached?: number;
          };
          if (typeof p.step === "number") savedStep = p.step;
          if (typeof p.maxReached === "number") savedMax = p.maxReached;
        } catch { /* ignore */ }
        const trocouPosse = resp.status === "posse_trocada";
        const localAjustado: Partial<RelatorioFormData> = trocouPosse
          ? { ...local, chefe_escala_assinatura: "", equipe: (local.equipe ?? []).map((m) => ({ ...m, assinatura_png: "" })) }
          : local;
        if (trocouPosse) {
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(localAjustado)); } catch { /* ignore */ }
        }
        form.reset(limparGraduacaoRelatorio({ ...defaultRelatorio, ...localAjustado, numero_escala: numeroEscala } as RelatorioFormData));
        setStep(Math.min(Math.max(0, savedStep), STEP_LABELS.length - 1));
        setMaxReached(Math.min(Math.max(savedMax, savedStep), STEP_LABELS.length - 1));
        setStarted(true);
        void carregarSugestoesEscala(numeroEscala);
        toast.success(trocouPosse
          ? "Continuando de onde você parou — reassine as áreas necessárias ✓"
          : "Continuando de onde você parou ✓", { duration: 7000 });


      })();
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function salvarHistorico(re: string, escala: string) {
    try {
      const nre = [re, ...reHistorico.filter((x) => x !== re)].slice(0, 5);
      const nesc = [escala, ...escalaHistorico.filter((x) => x !== escala)].slice(0, 8);
      localStorage.setItem(`${STORAGE_KEY}:hist_re`, JSON.stringify(nre));
      localStorage.setItem(`${STORAGE_KEY}:hist_escala`, JSON.stringify(nesc));
      setReHistorico(nre);
      setEscalaHistorico(nesc);
    } catch { /* ignore */ }
  }
  const [escalaError, setEscalaError] = useState<string | null>(null);
  const [tentativasEscalaInexistente, setTentativasEscalaInexistente] = useState(0);
  const [escalaLiberadaSemCadastro, setEscalaLiberadaSemCadastro] = useState<string | null>(null);
  const [ultimaEscalaInexistente, setUltimaEscalaInexistente] = useState<string | null>(null);
  // A escala digitada pertence a outro batalhão: avisamos e oferecemos o link certo.
  const [unidadeSugerida, setUnidadeSugerida] = useState<
    { codigo: string; re: string; slug: string; nome: string } | null
  >(null);
  const [avisoUnidade, setAvisoUnidade] = useState<string | null>(null);
  const [reError, setReError] = useState<string | null>(null);
  // Quando o policial chega encaminhado de outro batalhão, o ID e o RE vêm pela URL.
  const entradaDaUrlRef = useRef(false);
  useEffect(() => {
    if (entradaDaUrlRef.current) return;
    entradaDaUrlRef.current = true;
    try {
      const p = new URLSearchParams(window.location.search);
      const codigo = (p.get("escala") ?? "").replace(/[^A-Za-z0-9]/g, "");
      const re = (p.get("re") ?? "").trim();
      if (codigo) setEscalaId(codigo);
      if (re) setReResponsavel(re);
      if (codigo && p.get("trocou")) {
        setAvisoUnidade(
          `A escala ${codigo} pertence a este batalhão, por isso o preenchimento foi aberto aqui. Confirme o seu RE e toque em "Baixar escala e continuar".`,
        );
      }
    } catch { /* ignore */ }
  }, []);
  const [step, setStep] = useState(0);
  const [faltantesEquipe, setFaltantesEquipe] = useState<string[]>([]);
  const avisoEquipeExibido = useRef<string | null>(null);
  const [maxReached, setMaxReached] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // Enquanto envia (ou depois de enviado), a conferência de posse não deve
  // abrir o aviso de "perdeu a posse".
  const enviandoRef = useRef(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [mergedWithEscala, setMergedWithEscala] = useState(false);
  const [sugestoesEscala, setSugestoesEscala] = useState<SugestaoPolicial[]>([]);
  // null=desconhecido, true=escala oficial encontrada no servidor, false=não cadastrada
  const [escalaCadastrada, setEscalaCadastrada] = useState<boolean | null>(null);
  const [classificacaoEscala, setClassificacaoEscala] = useState<{
    tipo: "DEJEM" | "DELEGADA";
    grupoNome: string | null;
  } | null>(null);
  const extrairUploadFn = useServerFn(extrairPoliciaisDeUpload);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmEnvio, setConfirmEnvio] = useState(false);
  const [restaurandoNuvem, setRestaurandoNuvem] = useState(false);
  const [posseAviso, setPosseAviso] = useState<string | null>(null);
  const [posseTomada, setPosseTomada] = useState<{ re: string | null; em: string | null } | null>(null);
  const deviceId = useMemo(() => getDeviceId(), []);
  // Rascunho é reivindicado via iniciarOuAssumirRascunho (não usa mais carregarRascunho no cliente).
  const salvarRascunhoFn = useServerFn(salvarRascunho);
  const descartarRascunhoFn = useServerFn(descartarRascunho);
  const iniciarPosseFn = useServerFn(iniciarOuAssumirRascunho);
  const verificarPosseFn = useServerFn(verificarPosse);

  const form = useForm<RelatorioFormData>({
    resolver: zodResolver(relatorioSchema) as never,
    defaultValues: defaultRelatorio,
    mode: "onBlur",
  });

  // Opções dinâmicas de "Local de Emprego" (CPP) baseadas no tipo de serviço.
  const tipoServicoAtual = form.watch("tipo_servico");
  const [opcoesLocalCpp, setOpcoesLocalCpp] = useState<string[]>([]);
  useEffect(() => {
    let ativo = true;
    if (tipoServicoAtual !== "DEJEM" && tipoServicoAtual !== "DELEGADA") {
      setOpcoesLocalCpp([]);
      return;
    }
    listarCppLocaisPublico({ data: { grupo: tipoServicoAtual, unidade_slug: getUnidadeSlug() } })
      .then(({ itens }) => { if (ativo) setOpcoesLocalCpp(itens.map((r) => r.nome)); })
      .catch(() => { if (ativo) setOpcoesLocalCpp([]); });
    return () => {
      ativo = false;
    };
  }, [tipoServicoAtual]);

  function cancelarPreenchimento() {
    const escalaAtual = form.getValues("numero_escala") || escalaId;
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(`${STORAGE_KEY}:progress`); localStorage.removeItem(`${STORAGE_KEY}:re`); } catch { /* ignore */ }
    if (escalaAtual) {
      descartarRascunhoFn({ data: { unidade_slug: getUnidadeSlug(), device_id: deviceId, numero_escala: escalaAtual } }).catch(() => { /* ignore */ });
    }
    form.reset(defaultRelatorio);
    setEscalaId("");
    setReResponsavel("");
    setReError(null);
    setEscalaError(null);
    setStep(0);
    setMaxReached(0);
    setSugestoesEscala([]);
    setEscalaCadastrada(null);
    setClassificacaoEscala(null);
    setPosseAviso(null);
    setStarted(false);
    setConfirmCancel(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }


  const [askContinue, setAskContinue] = useState(false);
  const draftChoiceMadeRef = useRef(false);
  const [errosEnvio, setErrosEnvio] = useState<
    { etapa: number; etapaLabel: string; campo: string; mensagem: string }[] | null
  >(null);


  // O banner "Continuar rascunho" foi removido. Ao retornar à aba, o usuário
  // vai direto à tela de RE + ID; a recuperação do rascunho acontece
  // automaticamente no servidor via iniciarOuAssumirRascunho.


  function startNew() {
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(`${STORAGE_KEY}:progress`); localStorage.removeItem(`${STORAGE_KEY}:re`); } catch { /* ignore */ }
    form.reset(defaultRelatorio);
    setEscalaId("");
    setReResponsavel("");
    setStep(0);
    setMaxReached(0);
    setPosseAviso(null);
    draftChoiceMadeRef.current = true;
    setAskContinue(false);
  }

  function continueDraft() {
    const draft = loadDraft();
    form.reset(limparGraduacaoRelatorio(draft));
    if (draft.numero_escala) setEscalaId(draft.numero_escala);
    try {
      const savedRe = localStorage.getItem(`${STORAGE_KEY}:re`);
      if (savedRe) setReResponsavel(savedRe);
    } catch { /* ignore */ }
    // Retoma a etapa em que o usuário parou (se salva).
    let savedStep = 0;
    let savedMax = 0;
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY}:progress`);
      if (raw) {
        const p = JSON.parse(raw) as { step?: number; maxReached?: number };
        if (typeof p.step === "number") savedStep = p.step;
        if (typeof p.maxReached === "number") savedMax = p.maxReached;
      }
    } catch { /* ignore */ }
    setStep(Math.min(Math.max(0, savedStep), STEP_LABELS.length - 1));
    setMaxReached(Math.min(Math.max(savedMax, savedStep), STEP_LABELS.length - 1));
    setStarted(true);
    draftChoiceMadeRef.current = true;
    setAskContinue(false);
  }

  const [baixandoEscala, setBaixandoEscala] = useState(false);
  const buscarEscalaFn = useServerFn(buscarEscalaPorCodigo);
  const extrairFn = useServerFn(extrairPoliciaisDaEscala);
  const localizarOutraFn = useServerFn(localizarEscalaEmOutraUnidade);

  function preencherDaEscala(nomeArquivo: string) {
    const meses: Record<string, string> = {
      JAN: "01", FEV: "02", MAR: "03", ABR: "04", MAI: "05", JUN: "06",
      JUL: "07", AGO: "08", SET: "09", OUT: "10", NOV: "11", DEZ: "12",
    };
    // Data: aceita "01JUL26", "01-JUL-26", "01 JUL 2026", "01072026", "01/07/2026".
    const mDataAbrev = nomeArquivo.match(/(?:^|[^A-Za-z0-9])(\d{2})[\s\-_]?([A-Z]{3})[\s\-_]?(\d{2,4})/i);
    const mDataNum = nomeArquivo.match(/(?:^|[^A-Za-z0-9])(\d{2})[\/\-\.](\d{2})[\/\-\.](\d{2,4})/);
    if (mDataAbrev) {
      const dia = mDataAbrev[1];
      const mes = meses[mDataAbrev[2].toUpperCase()];
      const ano = mDataAbrev[3].length === 2 ? `20${mDataAbrev[3]}` : mDataAbrev[3];
      if (mes) form.setValue("data_servico", `${ano}-${mes}-${dia}`, { shouldValidate: false });
    } else if (mDataNum) {
      const dia = mDataNum[1];
      const mes = mDataNum[2];
      const ano = mDataNum[3].length === 2 ? `20${mDataNum[3]}` : mDataNum[3];
      form.setValue("data_servico", `${ano}-${mes}-${dia}`, { shouldValidate: false });
    }
    // Horário: aceita "DAS 11H00 ÀS 19H00", "DAS_10H00_ÀS_18H00", "11h00-19h00", "1100-1900".
    // Normaliza underscores para espaço para cobrir nomes como "DAS_10H00_ÀS_18H00".
    const nomeNorm = nomeArquivo.replace(/_/g, " ");
    let mHora = nomeNorm.match(/DAS\s+(\d{1,2})[Hh:](\d{2}).*?(?:ÀS|AS|A)\s+(\d{1,2})[Hh:](\d{2})/i);
    if (!mHora) {
      mHora = nomeNorm.match(/(\d{1,2})[Hh:](\d{2})[\s\-àAÀ]+(\d{1,2})[Hh:](\d{2})/);
    }
    if (!mHora) {
      // formato compacto sem separador de hora: 1100-1900 ou 1100 1900
      const m = nomeNorm.match(/(?:^|[^\d])(\d{2})(\d{2})[\s\-](\d{2})(\d{2})(?:[^\d]|$)/);
      if (m) mHora = m as unknown as RegExpMatchArray;
    }
    if (mHora) {
      const hi = `${mHora[1].padStart(2, "0")}:${mHora[2]}`;
      const hf = `${mHora[3].padStart(2, "0")}:${mHora[4]}`;
      form.setValue("hora_inicio", hi, { shouldValidate: false });
      form.setValue("hora_termino", hf, { shouldValidate: false });
    }
  }


  /**
   * Chama a função de posse no servidor. Retorna true se pode prosseguir com
   * o preenchimento. Se posse foi trocada, injeta o payload já limpo (sem
   * assinaturas) e volta o passo para 0.
   */
  function aplicarClassificacaoEscala(
    classificacao: { tipo: "DEJEM" | "DELEGADA"; grupoNome: string | null } | null,
  ) {
    setClassificacaoEscala(classificacao);
    if (!classificacao) return;
    const tipoAnterior = form.getValues("tipo_servico");
    form.setValue("tipo_servico", classificacao.tipo, { shouldValidate: true });
    // Sem grupo cadastrado, a categoria manual do rascunho continua válida.
    if (classificacao.tipo !== "DEJEM" || classificacao.grupoNome || tipoAnterior !== "DEJEM") {
      form.setValue(
        "dejem_subtipo",
        classificacao.tipo === "DEJEM" ? (classificacao.grupoNome ?? "") : "",
        { shouldValidate: true },
      );
    }
  }

  // OPM e data de início lidas do PDF prevalecem sobre o padrão e o nome do arquivo.
  function aplicarDadosDoPdf(extrai: object) {
    const d = extrai as { opm?: string | null; data_servico?: string | null };
    if (d.opm) form.setValue("opm", d.opm, { shouldValidate: true });
    if (d.data_servico) form.setValue("data_servico", d.data_servico, { shouldValidate: true });
  }

  async function carregarSugestoesEscala(codigo: string) {
    try {
      const [extrai, escala] = await Promise.all([
        extrairFn({ data: { unidade_slug: getUnidadeSlug(), codigo } }).catch(() => ({ policiais: [], comandante: null, opm: null })),
        buscarEscalaFn({ data: { unidade_slug: getUnidadeSlug(), codigo } }).catch(() => null),
      ]);
      if (escala?.encontrada && (escala.tipo === "DEJEM" || escala.tipo === "DELEGADA")) {
        aplicarClassificacaoEscala({ tipo: escala.tipo, grupoNome: escala.grupo_nome });
        setEscalaCadastrada(true);
      }
      aplicarDadosDoPdf(extrai);
      const lista: SugestaoPolicial[] = [];
      if (extrai.comandante) {
        lista.push({
          posto_graduacao: extrai.comandante.posto_graduacao,
          re: extrai.comandante.re,
          nome: extrai.comandante.nome,
          comandante: true,
        });
      }
      for (const p of extrai.policiais ?? []) {
        if (!lista.some((x) => x.re === p.re)) {
          lista.push({ posto_graduacao: p.posto_graduacao, re: p.re, nome: p.nome });
        }
      }
      setSugestoesEscala(lista);
    } catch {
      // silencioso — sugestões são opcionais
    }
  }

  async function reivindicarPosse(numeroEscala: string, re: string): Promise<boolean> {
    try {
      setRestaurandoNuvem(true);
      const resp = await iniciarPosseFn({
        data: { unidade_slug: getUnidadeSlug(), numero_escala: numeroEscala, re, device_id: deviceId },
      });
      if (resp.status === "enviado" || resp.status === "bloqueado") {
        const msg = (resp as { mensagem?: string }).mensagem
          || "Não foi possível iniciar o preenchimento desta escala.";
        toast.error(msg, { duration: 10000 });
        setPosseAviso(msg);
        return false;
      }
      if (resp.status === "novo") {
        setPosseAviso(null);
        return true;
      }
      if (resp.status === "retomado" && resp.rascunho) {
        const payload = { ...defaultRelatorio, ...(resp.rascunho.payload as Partial<RelatorioFormData>) };
        payload.numero_escala = numeroEscala;

        // Status "retomado" = a nuvem já registrava este device_id como dono.
        // Ninguém tomou posse no meio do caminho → é seguro reaproveitar as
        // assinaturas guardadas no localStorage deste aparelho.
        let assinaturasPreservadas = false;
        try {
          const savedDevice = localStorage.getItem(`${STORAGE_KEY}:device`);
          const raw = localStorage.getItem(chaveRascunhoLocal());
          if (savedDevice === deviceId && raw) {
            const local = JSON.parse(raw) as Partial<RelatorioFormData>;
            if (local.numero_escala === numeroEscala) {
              if (typeof local.chefe_escala_assinatura === "string" && local.chefe_escala_assinatura.length > 50) {
                payload.chefe_escala_assinatura = local.chefe_escala_assinatura;
                assinaturasPreservadas = true;
              }
              const assMap = new Map<string, string>();
              for (const m of local.equipe ?? []) {
                if (m?.re && typeof m.assinatura_png === "string" && m.assinatura_png.length > 50) {
                  assMap.set(m.re, m.assinatura_png);
                }
              }
              if (assMap.size > 0) {
                payload.equipe = (payload.equipe ?? []).map((m) => {
                  const sig = m.re ? assMap.get(m.re) : undefined;
                  return sig ? { ...m, assinatura_png: sig } : m;
                });
                assinaturasPreservadas = true;
              }
            }
          }
        } catch { /* ignore */ }

        form.reset(limparGraduacaoRelatorio(payload));
        const etapa = Math.min(Math.max(0, resp.rascunho.etapa ?? 0), STEP_LABELS.length - 1);
        setStep(etapa);
        setMaxReached(etapa);
        setStarted(true);
        setAskContinue(false);
        setPosseAviso(null);
        const quando = resp.rascunho.atualizado_em
          ? new Date(resp.rascunho.atualizado_em).toLocaleString("pt-BR")
          : "";
        const base = quando ? `Rascunho recuperado (atualizado em ${quando})` : "Rascunho recuperado";
        toast.success(assinaturasPreservadas ? `${base} — assinaturas preservadas neste aparelho ✓` : base);
        void carregarSugestoesEscala(numeroEscala);
        return false; // já entrou no fluxo, não precisa continuar handleStart
      }

      if (resp.status === "posse_trocada" && resp.rascunho) {
        const payload = { ...defaultRelatorio, ...(resp.rascunho.payload as Partial<RelatorioFormData>) };
        payload.numero_escala = numeroEscala;
        // Servidor já removeu assinaturas do payload; reforçamos aqui e
        // limpamos o localStorage deste aparelho para que uma futura recarga
        // (que virá como "retomado") não ressuscite assinaturas antigas.
        payload.chefe_escala_assinatura = "";
        payload.equipe = (payload.equipe ?? []).map((m) => ({ ...m, assinatura_png: "" }));
        try {
          const raw = localStorage.getItem(chaveRascunhoLocal());
          if (raw) {
            const local = JSON.parse(raw) as Partial<RelatorioFormData>;
            local.chefe_escala_assinatura = "";
            local.equipe = (local.equipe ?? []).map((m) => ({ ...m, assinatura_png: "" }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
          }
        } catch { /* ignore */ }
        form.reset(limparGraduacaoRelatorio(payload));
        setStep(0);
        setMaxReached(0);
        setStarted(true);
        setAskContinue(false);
        const reAnt = (resp as { re_anterior?: string | null }).re_anterior || "outro RE";
        setPosseAviso(
          `Posse assumida por este aparelho. As assinaturas coletadas anteriormente (por ${reAnt}) foram apagadas e precisarão ser refeitas aqui. Isto ficou registrado para o administrador.`,
        );
        toast.warning("Posse trocada — assinaturas foram apagadas e devem ser refeitas neste aparelho.", { duration: 8000 });
        void carregarSugestoesEscala(numeroEscala);
        return false;
      }

      return true;
    } catch (err) {
      toast.error((err as Error).message);
      return false;
    } finally {
      setRestaurandoNuvem(false);
    }
  }

  function validarEntradaInicial(): { ok: true; v: string; re: string } | { ok: false } {
    const v = escalaId.trim();
    const re = reResponsavel.trim();
    let ok = true;
    if (!re) { setReError("Informe seu RE (ex.: 123456-0) para iniciar."); ok = false; } else { setReError(null); }
    if (!v) { setEscalaError("Informe o número/ID da escala para continuar."); ok = false; } else { setEscalaError(null); }
    if (!ok) return { ok: false };
    return { ok: true, v, re };
  }

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    const parsed = validarEntradaInicial();
    if (!parsed.ok) return;
    const { v, re } = parsed;

    setBaixandoEscala(true);
    try {
      const [resSettled, extraiSettled] = await Promise.allSettled([
        buscarEscalaFn({ data: { unidade_slug: getUnidadeSlug(), codigo: v } }),
        extrairFn({ data: { unidade_slug: getUnidadeSlug(), codigo: v } }),
      ]);
      const resultadoBusca = resSettled.status === "fulfilled" ? resSettled.value : null;
      const res = resultadoBusca?.encontrada ? resultadoBusca : null;
      const extrai = extraiSettled.status === "fulfilled" ? extraiSettled.value : { policiais: [], comandante: null };

      if (res) {
        setEscalaError(null);
        setTentativasEscalaInexistente(0);
        setEscalaLiberadaSemCadastro(null);
        setUltimaEscalaInexistente(null);
        setEscalaCadastrada(true);
        salvarHistorico(re, v);
        form.setValue("numero_escala", v, { shouldValidate: false });

        // Só cria ou recupera um rascunho depois de confirmar que a escala existe.
        const seguir = await reivindicarPosse(v, re);
        aplicarClassificacaoEscala(
          res.tipo === "DEJEM" || res.tipo === "DELEGADA"
            ? { tipo: res.tipo, grupoNome: res.grupo_nome }
            : null,
        );
        if (!seguir) return;

        window.open(res.signed_url, "_blank");
        preencherDaEscala(res.nome_arquivo);
        aplicarDadosDoPdf(extrai);
      } else {
        setEscalaCadastrada(false);
        setClassificacaoEscala(null);
        if (resSettled.status === "rejected") {
          throw new Error("Não foi possível consultar a escala agora. Verifique sua conexão e tente novamente.");
        }

        // O ID pode existir em outro batalhão: em vez de dizer "não encontrado",
        // avisamos e oferecemos abrir o link certo com o que já foi digitado.
        const outra = (await localizarOutraFn({
          data: { unidade_slug: getUnidadeSlug(), codigo: v },
        }).catch(() => null)) as
          | { encontrada: boolean; slug?: string; nome_unidade?: string | null }
          | null;
        if (outra?.encontrada && outra.slug) {
          setEscalaError(null);
          setUnidadeSugerida({
            codigo: v,
            re,
            slug: outra.slug,
            nome: (outra.nome_unidade ?? outra.slug).trim() || outra.slug,
          });
          return;
        }

        const novaTentativa = ultimaEscalaInexistente === v ? tentativasEscalaInexistente + 1 : 1;
        setUltimaEscalaInexistente(v);
        setTentativasEscalaInexistente(novaTentativa);
        const restantes = Math.max(0, 3 - novaTentativa);
        if (novaTentativa >= 3) {
          setEscalaLiberadaSemCadastro(v);
          setEscalaError(
            `ID ${v} não encontrado. Confirme o número ou contate o administrador. Se precisar, agora você pode continuar sem a escala.`,
          );
        } else {
          setEscalaLiberadaSemCadastro(null);
          setEscalaError(
            `ID ${v} não encontrado. Verifique se digitou corretamente ou contate o administrador. ${restantes === 1 ? "Após mais 1 tentativa, será possível continuar sem a escala." : `Após mais ${restantes} tentativas, será possível continuar sem a escala.`}`,
          );
        }
        return;
      }

      const lista: SugestaoPolicial[] = [];
      if (extrai.comandante) {
        lista.push({
          posto_graduacao: extrai.comandante.posto_graduacao,
          re: extrai.comandante.re,
          nome: extrai.comandante.nome,
          comandante: true,
        });
      }
      for (const p of extrai.policiais ?? []) {
        if (!lista.some((x) => x.re === p.re)) {
          lista.push({ posto_graduacao: p.posto_graduacao, re: p.re, nome: p.nome });
        }
      }
      setSugestoesEscala(lista);
      if (res && lista.length > 0) {
        toast.success(`Escala baixada — ${lista.length} policial(is) identificado(s) na escala`);
      } else if (res) {
        toast.success(`Escala ${res.nome_arquivo} pronta para baixar`);
      }
      setStarted(true);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBaixandoEscala(false);
    }
  }

  // Abre o preenchimento no batalhão dono da escala, com ID e RE já preenchidos.
  function irParaUnidadeDaEscala() {
    const alvo = unidadeSugerida;
    if (!alvo) return;
    setUnidadeSlug(alvo.slug);
    try {
      const q = new URLSearchParams({ u: alvo.slug, escala: alvo.codigo, re: alvo.re, trocou: "1" });
      window.location.assign(`/novo-relatorio?${q.toString()}`);
    } catch { /* ignore */ }
  }

  async function pularDownload() {
    const parsed = validarEntradaInicial();
    if (!parsed.ok) return;
    const { v, re } = parsed;
    if (escalaLiberadaSemCadastro !== v) {
      setEscalaError("Primeiro confirme o ID. Só será possível continuar após três tentativas com um ID não encontrado.");
      return;
    }
    salvarHistorico(re, v);
    form.setValue("numero_escala", v, { shouldValidate: false });
    const seguir = await reivindicarPosse(v, re);
    if (!seguir) return;
    setStarted(true);
  }

  // Recebe o resultado do upload manual da escala (Etapa 1 e Revisão) e tenta
  // extrair a lista de policiais para popular as sugestões, sem bloquear em erro.
  async function handleAnexoEscala(info: { storage_path: string; nome_arquivo: string }) {
    form.setValue("escala_upload_path", info.storage_path, { shouldValidate: false });
    setEscalaCadastrada(false); // upload = supre a ausência oficial
    try {
      const extrai = await extrairUploadFn({ data: { unidade_slug: getUnidadeSlug(), storage_path: info.storage_path } });
      if ("opm" in extrai && extrai.opm) form.setValue("opm", extrai.opm, { shouldValidate: true });
      if ("data_servico" in extrai && extrai.data_servico) form.setValue("data_servico", extrai.data_servico, { shouldValidate: true });
      const lista: SugestaoPolicial[] = [];
      if (extrai.comandante) {
        lista.push({
          posto_graduacao: extrai.comandante.posto_graduacao,
          re: extrai.comandante.re,
          nome: extrai.comandante.nome,
          comandante: true,
        });
      }
      for (const p of extrai.policiais ?? []) {
        if (!lista.some((x) => x.re === p.re)) {
          lista.push({ posto_graduacao: p.posto_graduacao, re: p.re, nome: p.nome });
        }
      }
      if (lista.length > 0) {
        setSugestoesEscala(lista);
        toast.success(`Escala anexada — ${lista.length} policial(is) identificado(s)`);
      }
      // Auto-preenche data/hora a partir do nome do arquivo, como no fluxo oficial.
      preencherDaEscala(info.nome_arquivo);
      aplicarDadosDoPdf(extrai);
      // Fallback: se o nome não trouxer, usa o que o parser achou no conteúdo.
      const cur = form.getValues();
      const e = extrai as unknown as { data_servico?: string | null; hora_inicio?: string | null; hora_termino?: string | null };
      if (!cur.data_servico && e.data_servico) {
        form.setValue("data_servico", e.data_servico, { shouldValidate: false });
      }
      if (!cur.hora_inicio && e.hora_inicio) {
        form.setValue("hora_inicio", e.hora_inicio, { shouldValidate: false });
      }
      if (!cur.hora_termino && e.hora_termino) {
        form.setValue("hora_termino", e.hora_termino, { shouldValidate: false });
      }
    } catch {
      /* extração é oportunista */
    }
  }

  function removerAnexoEscala() {
    form.setValue("escala_upload_path", null, { shouldValidate: false });
  }

  // Save draft on change.
  // - localStorage guarda TUDO (inclusive assinaturas) para sobreviver a reload
  //   de aba em preenchimentos longos (turnos de 8h+). Fica só no aparelho.
  // - Nuvem recebe SEM assinaturas (anti-fraude: outro aparelho não recupera).
  const watched = form.watch();
  const [ultimoSalvo, setUltimoSalvo] = useState<Date | null>(null);
  const [erroSalvamento, setErroSalvamento] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(watched));
        localStorage.setItem(`${STORAGE_KEY}:device`, deviceId);
        if (reResponsavel.trim()) localStorage.setItem(`${STORAGE_KEY}:re`, reResponsavel.trim());
      } catch { /* ignore */ }
      const stripped = {
        ...watched,
        chefe_escala_assinatura: "",
        equipe: (watched.equipe ?? []).map((m) => ({ ...m, assinatura_png: "" })),
      };
      // Backup na nuvem — apenas quando já iniciou e há número de escala.
      const numeroEscala = (watched.numero_escala || "").trim();
      if (started && numeroEscala) {
        salvarRascunhoFn({
          data: {
            unidade_slug: getUnidadeSlug(),
          numero_escala: numeroEscala,
            payload: stripped as unknown as Record<string, unknown>,
            etapa: step,
            device_id: deviceId,
            re: reResponsavel.trim() || undefined,
          },
        })
          .then(() => { setUltimoSalvo(new Date()); setErroSalvamento(false); })
          .catch(() => { setErroSalvamento(true); });
      } else {
        setUltimoSalvo(new Date());
      }
    }, 1500);
    return () => clearTimeout(t);
  }, [watched, started, step, salvarRascunhoFn, deviceId, reResponsavel]);

  // Heartbeat de 5min: mantém o rascunho "vivo" na nuvem mesmo sem edições,
  // para turnos longos (8h+) onde o usuário pode ficar horas sem mexer.
  useEffect(() => {
    if (!started) return;
    const numeroEscala = (form.getValues("numero_escala") || "").trim();
    if (!numeroEscala) return;
    const id = setInterval(() => {
      const atual = form.getValues();
      const stripped = {
        ...atual,
        chefe_escala_assinatura: "",
        equipe: (atual.equipe ?? []).map((m) => ({ ...m, assinatura_png: "" })),
      };
      salvarRascunhoFn({
        data: {
          unidade_slug: getUnidadeSlug(),
          numero_escala: numeroEscala,
          payload: stripped as unknown as Record<string, unknown>,
          etapa: step,
          device_id: deviceId,
          re: reResponsavel.trim() || undefined,
        },
      })
        .then(() => setUltimoSalvo(new Date()))
        .catch(() => { /* ignore */ });
    }, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [started, step, salvarRascunhoFn, deviceId, reResponsavel, form]);


  // Persiste a etapa atual para permitir retomar o rascunho no mesmo lugar.
  useEffect(() => {
    if (!started) return;
    try {
      localStorage.setItem(
        `${STORAGE_KEY}:progress`,
        JSON.stringify({ step, maxReached }),
      );
    } catch { /* ignore */ }
  }, [step, maxReached, started]);

  // Polling anti-fraude: detecta se outro aparelho assumiu esta escala.
  useEffect(() => {
    if (!started) return;
    const numeroEscala = (form.getValues("numero_escala") || "").trim();
    if (!numeroEscala) return;
    let cancelled = false;
    let inFlight = false;
    const check = async () => {
      if (inFlight || enviandoRef.current) return;
      inFlight = true;
      try {
        const resp = await verificarPosseFn({ data: { unidade_slug: getUnidadeSlug(), device_id: deviceId, numero_escala: numeroEscala } });
        if (cancelled || enviandoRef.current) return;
        if (resp.enviado) {
          setPosseTomada({ re: null, em: new Date().toISOString() });
          return;
        }
        if (resp.posse_perdida) {
          setPosseTomada({
            re: resp.re_responsavel ?? null,
            em: resp.ultima_troca?.em ?? null,
          });
        }
      } catch { /* offline: ignora */ }
      finally { inFlight = false; }
    };
    check();
    const id = setInterval(check, 10000);
    return () => { cancelled = true; clearInterval(id); };
  }, [started, deviceId, verificarPosseFn, form]);



  // Etapa de Efetivo desativada: os números são calculados automaticamente
  // a partir da equipe informada na Etapa 2.
  const equipeParaEfetivo = form.watch("equipe") ?? [];
  const { oficiais, pracas } = useMemo(() => {
    let of = 0;
    let pr = 0;
    for (const m of equipeParaEfetivo) {
      const posto = (m?.posto_graduacao ?? "").trim();
      if (!posto) continue;
      const ehOficial = /(asp|^\s*ten|ten\s*cel|cap|maj|cel)/i.test(posto) && !/sub\s*ten/i.test(posto);
      if (ehOficial) of += 1;
      else pr += 1;
    }
    return { oficiais: of, pracas: pr };
  }, [equipeParaEfetivo]);
  const totalEfetivo = oficiais + pracas;

  useEffect(() => {
    form.setValue("oficiais", oficiais, { shouldValidate: false });
    form.setValue("pracas", pracas, { shouldValidate: false });
  }, [oficiais, pracas, form]);


  const historico = form.watch("historico") ?? "";

  // Encarregado === Chefe de Escala: sincroniza automaticamente sempre que
  // o encarregado da equipe muda (nome, posto ou assinatura).
  const equipeWatch = form.watch("equipe") ?? [];
  const encarregadoAtual = useMemo(
    () => equipeWatch.find((m) => m?.encarregado && m?.nome?.trim() && m?.posto_graduacao?.trim()),
    [equipeWatch],
  );
  useEffect(() => {
    if (!encarregadoAtual) return;
    form.setValue("chefe_escala_nome", encarregadoAtual.nome, { shouldValidate: false });
    form.clearErrors("chefe_escala_nome");
    form.setValue("chefe_escala_posto", encarregadoAtual.posto_graduacao, { shouldValidate: false });
    form.clearErrors("chefe_escala_posto");
    if (encarregadoAtual.assinatura_png && encarregadoAtual.assinatura_png.length > 50) {
      form.setValue("chefe_escala_assinatura", encarregadoAtual.assinatura_png, { shouldValidate: false });
      form.clearErrors("chefe_escala_assinatura");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encarregadoAtual?.nome, encarregadoAtual?.posto_graduacao, encarregadoAtual?.assinatura_png]);

  function obterValoresComChefeSincronizado(): RelatorioFormData {
    const values = form.getValues();
    const encarregado = (values.equipe ?? []).find((m) => m?.encarregado && !m?.ausente);
    if (!encarregado) return values;

    const sincronizado: RelatorioFormData = {
      ...values,
      chefe_escala_posto: encarregado.posto_graduacao || values.chefe_escala_posto,
      chefe_escala_nome: encarregado.nome || values.chefe_escala_nome,
      chefe_escala_assinatura:
        (encarregado.assinatura_png ?? "").length > 50
          ? encarregado.assinatura_png
          : values.chefe_escala_assinatura,
    };

    if (sincronizado.chefe_escala_posto !== values.chefe_escala_posto) {
      form.setValue("chefe_escala_posto", sincronizado.chefe_escala_posto, { shouldValidate: false });
      form.clearErrors("chefe_escala_posto");
    }
    if (sincronizado.chefe_escala_nome !== values.chefe_escala_nome) {
      form.setValue("chefe_escala_nome", sincronizado.chefe_escala_nome, { shouldValidate: false });
      form.clearErrors("chefe_escala_nome");
    }
    if (sincronizado.chefe_escala_assinatura !== values.chefe_escala_assinatura) {
      form.setValue("chefe_escala_assinatura", sincronizado.chefe_escala_assinatura, { shouldValidate: false });
      form.clearErrors("chefe_escala_assinatura");
    }

    return sincronizado;
  }


  function conferirPoliciaisNasEquipes(): boolean {
    const faltantes = policiaisSemEquipe(form.getValues("equipe") ?? [], form.getValues("distribuicao") ?? []);
    if (faltantes.length === 0) return true;
    const chaveRelatorio = `${reResponsavel ?? ""}:${form.getValues("numero_escala")}`;
    if (avisoEquipeExibido.current === chaveRelatorio) return true;
    avisoEquipeExibido.current = chaveRelatorio;
    setFaltantesEquipe(faltantes.map((p) => `${p.posto_graduacao} ${p.nome}${p.re ? ` — RE ${p.re}` : ""}`));
    return false;
  }

  async function goNext() {
    if (step === 4 && !conferirPoliciaisNasEquipes()) return;
    obterValoresComChefeSincronizado();
    if (step < STEP_SCHEMAS.length) {
      const fields = STEP_FIELDS[step];
      const ok = await form.trigger(fields as never);
      if (!ok) {
        toast.error("Confira os campos destacados antes de continuar.");
        requestAnimationFrame(() => {
          document.querySelector<HTMLElement>('[role="alert"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
        return;
      }
      if (step === 1) {
        const equipeAtual = form.getValues("equipe") ?? [];
        const temEncarregado = equipeAtual.some(
          (m) => m?.encarregado && !m?.ausente && (m?.nome ?? "").trim().length > 0,
        );
        if (!temEncarregado) {
          toast.error("Selecione o Encarregado da equipe antes de continuar.");
          return;
        }
      }
    }

    const next = Math.min(step + 1, STEP_LABELS.length - 1);
    setStep(next);
    setMaxReached((m) => Math.max(m, next));
  }

  function goBack() {
    setStep((s) => Math.max(0, s - 1));
  }

  function reportarErros(issues: readonly { path: (string | number)[]; message: string }[]) {
    const lista = issues.slice(0, 20).map((iss) => {
      const raiz = String(iss.path[0] ?? "");
      const etapa = etapaDoCampo(raiz);
      return {
        etapa,
        etapaLabel: STEP_LABELS[etapa] ?? `Etapa ${etapa + 1}`,
        campo: rotularCampo(iss.path),
        mensagem: iss.message,
      };
    });
    setErrosEnvio(lista);
    toast.error(`${issues.length} campo(s) precisam ser corrigidos antes do envio.`);
  }

  async function handlePreview() {
    if (!conferirPoliciaisNasEquipes()) return;
    const parsed = relatorioSchema.safeParse(obterValoresComChefeSincronizado());
    if (!parsed.success) {
      reportarErros(parsed.error.issues);
      return;
    }

    setPreviewLoading(true);
    try {
      const v = parsed.data;
      const { previewRelatorioPdf } = await import("@/lib/relatorio.functions");
      const ausentesLocais = (v.equipe ?? []).filter((m) => !!m.ausente);
      console.log("[handlePreview] equipe=", v.equipe.length, "ausentes=", ausentesLocais.length, ausentesLocais.map((m) => ({ re: m.re, nome: m.nome })));
      const resp = await previewRelatorioPdf({
        data: {
          tipo_servico: v.tipo_servico,
          dejem_subtipo: v.dejem_subtipo || "",
          unidade_slug: getUnidadeSlug(),
          numero_escala: v.numero_escala,
          opm: v.opm,
          data_servico: v.data_servico,
          hora_inicio: v.hora_inicio,
          hora_termino: v.hora_termino,
          mapa_forca: v.mapa_forca || "",
          protocolo_resultado: v.protocolo_resultado || "",
          sicoordop_indisponivel: !!v.sicoordop_indisponivel,
          processo_sei: v.processo_sei || "",
          oficiais: v.oficiais,
          pracas: v.pracas,
          viaturas_4_rodas: v.viaturas_4_rodas,
          viaturas_2_rodas: v.viaturas_2_rodas,
          historico: v.historico,
          observacoes: v.observacoes || null,
          chefe_escala_posto: v.chefe_escala_posto,
          chefe_escala_nome: v.chefe_escala_nome,
          chefe_escala_assinatura: v.chefe_escala_assinatura,
          escala_upload_path: v.escala_upload_path ?? null,
          equipe: v.equipe.map((m) => ({
            posto_graduacao: m.posto_graduacao ?? "",
            re: m.re ?? "",
            nome: m.nome ?? "",
            telefone: m.telefone ?? "",
            assinatura_png: m.assinatura_png ?? "",
            ausente: !!m.ausente,
            encarregado: !!(m as { encarregado?: boolean }).encarregado,

          })),
          distribuicao: v.distribuicao,
        },
      });
      const { pdf_base64, merged_with_escala } = resp;
      const escalaEncontrada = (resp as { escala_encontrada?: boolean }).escala_encontrada;
      const bin = atob(pdf_base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const blob = new Blob([arr], { type: "application/pdf" });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setMergedWithEscala(merged_with_escala);
      setPreviewOpen(true);
      if (ausentesLocais.length > 0 && !escalaEncontrada) {
        toast.warning(
          "Escala original não encontrada no acervo — o carimbo AUSENTE só aparece quando a escala está anexada. Peça ao administrador para cadastrar o PDF da escala.",
        );
      }


    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao gerar pré-visualização";
      toast.error(msg);
    } finally {
      setPreviewLoading(false);
    }
  }

  function closePreview() {
    setPreviewOpen(false);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  }

  async function onSubmit() {
    const parsed = relatorioSchema.safeParse(obterValoresComChefeSincronizado());
    if (!parsed.success) {
      reportarErros(parsed.error.issues);
      return;
    }

    setSubmitting(true);
    enviandoRef.current = true;
    const values = parsed.data;
    const { submitRelatorio } = await import("@/lib/relatorio.functions");

    // Erros que NÃO devem ser retentados (falhas de regra de negócio/validação).
    const naoRetentar = (msg: string) => {
      const m = msg.toLowerCase();
      return (
        m.includes("já enviad") ||
        m.includes("ja enviad") ||
        m.includes("duplicad") ||
        m.includes("não autorizado") ||
        m.includes("nao autorizado") ||
        m.includes("unauthorized") ||
        m.includes("forbidden") ||
        m.includes("inválid") ||
        m.includes("invalid")
      );
    };

    // Backoff: 0s (imediato), 2s, 5s, 10s, 20s → até 5 tentativas.
    const delays = [0, 2000, 5000, 10000, 20000];
    const toastId = "envio-relatorio";
    let ultimoErro: unknown = null;

    for (let tentativa = 0; tentativa < delays.length; tentativa++) {
      if (delays[tentativa] > 0) {
        toast.loading(
          `Falha de rede. Nova tentativa em ${Math.round(delays[tentativa] / 1000)}s… (tentativa ${tentativa + 1} de ${delays.length})`,
          { id: toastId },
        );
        await new Promise((r) => setTimeout(r, delays[tentativa]));
      }
      toast.loading(
        tentativa === 0
          ? "Enviando relatório…"
          : `Reenviando… (tentativa ${tentativa + 1} de ${delays.length})`,
        { id: toastId },
      );
      try {
        const { codigo, enviado_em: enviadoEm, protocolo } = await submitRelatorio({
          data: { relatorio: values, unidade_slug: getUnidadeSlug(), device_id: deviceId },
        });
        toast.success("Relatório enviado com sucesso.", { id: toastId });
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(`${STORAGE_KEY}:progress`); localStorage.removeItem(`${STORAGE_KEY}:re`);
        descartarRascunhoFn({ data: { unidade_slug: getUnidadeSlug(), device_id: deviceId, numero_escala: values.numero_escala } }).catch(() => { /* ignore */ });
        setSubmitting(false);
        navigate({
          to: "/novo-relatorio/sucesso",
          search: { codigo, enviado_em: enviadoEm, protocolo: protocolo ?? undefined },
        });
        return;
      } catch (err) {
        ultimoErro = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (naoRetentar(msg)) {
          toast.error(msg, { id: toastId });
          mostrarErroSuporte(msg);
          enviandoRef.current = false;
          setSubmitting(false);
          return;
        }
        // Se está offline, espera voltar a conexão antes do próximo ciclo.
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          toast.loading("Sem conexão. Aguardando internet voltar para reenviar…", { id: toastId });
          await new Promise<void>((resolve) => {
            const on = () => { window.removeEventListener("online", on); resolve(); };
            window.addEventListener("online", on);
          });
        }
        // segue para próxima tentativa
      }
    }

    const msgFinal = ultimoErro instanceof Error ? ultimoErro.message : "Erro desconhecido";
    toast.error(
      `Não foi possível enviar após várias tentativas. Seus dados estão salvos — tente novamente em instantes. Detalhe: ${msgFinal}`,
      { id: toastId, duration: 10000 },
    );
    mostrarErroSuporte(msgFinal);
    enviandoRef.current = false;
    setSubmitting(false);
  }

  if (unidadeError) return <div className="mx-auto max-w-lg p-6"><h1 className="text-xl font-semibold">Unidade indisponível</h1><p className="mt-3 text-muted-foreground">Abra o link de um batalhão ativo para continuar.</p></div>;
  if (!unidade) return <div className="mx-auto max-w-lg p-6" role="status">Carregando unidade…</div>;

  return (
    <div className="min-h-screen bg-muted/30 overflow-x-hidden">
      <header className="border-b bg-background sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          {started ? (
            // Durante o preenchimento, o logo NÃO é um link. Isso evita que, no
            // iOS Safari, um tap-through no botão CPP vizinho dispare uma
            // navegação para a mesma rota e faça o componente remontar (o que
            // reseta o estado `started` e joga o usuário de volta à tela inicial).
            <div className="flex items-center gap-2 min-w-0">
              <img src={logoUrl} alt={unitShort} className="h-8 w-8 object-contain shrink-0" />
              <span className="font-semibold text-sm sm:text-base truncate">{portalTitle}</span>
            </div>
          ) : (
            <Link to="/novo-relatorio" className="flex items-center gap-2 min-w-0">
              <img src={logoUrl} alt={unitShort} className="h-8 w-8 object-contain shrink-0" />
              <span className="font-semibold text-sm sm:text-base truncate">{portalTitle}</span>
            </Link>
          )}
          <div className="flex items-center gap-2 shrink-0">
            {started && (
              <span className={`hidden sm:inline text-[11px] sm:text-xs ${erroSalvamento ? "text-destructive" : "text-muted-foreground"}`}>
                {erroSalvamento
                  ? "⚠ Falha ao salvar"
                  : ultimoSalvo
                  ? `Salvo às ${ultimoSalvo.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
                  : "Salvando…"}
              </span>
            )}
            {started && reResponsavel && escalaId && (
              <CppPickerButton
                atual={null}
                viewerOnly
                numeroEscala={escalaId ?? undefined}
                label="Ver CPP"
                variant="warning"
                className="border-2 border-warning-foreground/20 shadow-elevated ring-4 ring-warning/25 ring-offset-2 ring-offset-background"
              />
            )}
          </div>
        </div>
      </header>





      <Dialog open={faltantesEquipe.length > 0} onOpenChange={(open) => { if (!open) setFaltantesEquipe([]); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-warning-foreground">
              <AlertTriangle className="h-5 w-5 shrink-0" /> Policiais sem equipe
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-foreground">
            {faltantesEquipe.length === 1 ? "O policial abaixo ainda não foi adicionado a uma equipe." : "Os policiais abaixo ainda não foram adicionados às equipes."} Volte para completar a distribuição. Se preferir manter assim, tente avançar novamente: a próxima tentativa será liberada. Policiais ausentes não entram neste aviso.
          </p>
          <ul className="max-h-64 space-y-2 overflow-y-auto rounded-md border border-warning/30 bg-warning/10 p-3 text-sm text-foreground">
            {faltantesEquipe.map((nome, index) => <li key={index} className="break-words font-medium">{nome}</li>)}
          </ul>
          <DialogFooter>
            <Button type="button" onClick={() => { setFaltantesEquipe([]); setStep(4); }}>Voltar às equipes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!errosEnvio} onOpenChange={(o) => { if (!o) setErrosEnvio(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" /> Não foi possível enviar
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Corrija os campos abaixo. Clique em <b>Ir para etapa</b> para abrir onde está o problema.
          </p>
          <div className="max-h-[50svh] overflow-y-auto space-y-3 pr-1">
            {Array.from(new Set((errosEnvio ?? []).map((e) => e.etapa))).map((etapaIdx) => {
              const doStep = (errosEnvio ?? []).filter((e) => e.etapa === etapaIdx);
              return (
                <div key={etapaIdx} className="rounded-md border p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-medium">
                      Etapa {etapaIdx + 1} — {STEP_LABELS[etapaIdx]}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setStep(etapaIdx);
                        setMaxReached((m) => Math.max(m, etapaIdx));
                        setErrosEnvio(null);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Ir para etapa
                    </Button>
                  </div>
                  <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
                    {doStep.map((e, i) => (
                      <li key={i}>
                        <b>{e.campo}:</b> {e.mensagem}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setErrosEnvio(null)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      <Dialog open={!!posseTomada} onOpenChange={() => { /* bloqueado até o usuário decidir */ }}>
        <DialogContent className="max-w-md" onEscapeKeyDown={(e) => e.preventDefault()} onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" /> Posse perdida
            </DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground space-y-2">
            <p>
              Esta escala foi assumida por outro aparelho
              {posseTomada?.re ? <> (RE <b>{posseTomada.re}</b>)</> : null}
              {posseTomada?.em ? <> às <b>{new Date(posseTomada.em).toLocaleString("pt-BR")}</b></> : null}.
              Você foi desconectado do preenchimento.
            </p>
            <p>
              Se você retomar a posse neste aparelho, todas as assinaturas coletadas serão apagadas e precisarão ser refeitas aqui. Este evento fica registrado para o administrador.
            </p>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => { setPosseTomada(null); cancelarPreenchimento(); }}>
              Sair
            </Button>
            <Button
              onClick={async () => {
                const numeroEscala = (form.getValues("numero_escala") || escalaId).trim();
                const re = reResponsavel.trim();
                if (!numeroEscala || !re) { setPosseTomada(null); cancelarPreenchimento(); return; }
                setPosseTomada(null);
                await reivindicarPosse(numeroEscala, re);
              }}
            >
              Recuperar posse
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      <Dialog open={!!unidadeSugerida} onOpenChange={(o) => { if (!o) setUnidadeSugerida(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
              Esta escala é de outro batalhão
            </DialogTitle>
          </DialogHeader>
          {unidadeSugerida && (
            <div className="space-y-3 text-sm">
              <p>
                A escala <span className="font-semibold">{unidadeSugerida.codigo}</span> pertence ao{" "}
                <span className="font-semibold">{unidadeSugerida.nome}</span>. Este formulário está
                aberto para {unitShort}.
              </p>
              <p className="text-xs text-muted-foreground leading-snug">
                Toque em <span className="font-semibold">Abrir no {unidadeSugerida.nome}</span> para
                continuar lá. O ID da escala e o seu RE já vão preenchidos.
              </p>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setUnidadeSugerida(null)}>
              Continuar aqui
            </Button>
            <Button onClick={irParaUnidadeDaEscala} disabled={!unidadeSugerida}>
              Abrir no {unidadeSugerida?.nome}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      <main className="max-w-4xl mx-auto px-4 py-6 sm:py-10">
        {!started && !askContinue && <TutorialBanner />}
        {askContinue ? null : !started ? (
          <div className="relative max-w-md mx-auto mt-2 sm:mt-10">
            {/* Ambient glow */}
            <div
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-full max-w-[120%] opacity-70"
              style={{ background: "var(--gradient-glow)" }}
              aria-hidden
            />

            <div className="relative mb-6 flex flex-wrap justify-center gap-2">
              <TutorialButton />
            </div>


            <div className="relative mb-6 text-center">
              <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-elevated shadow-elegant ring-1 ring-border/60">
                <img src={logoUrl} alt={unitShort} className="h-12 w-12 object-contain" />
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Relatório de <span className="text-gradient">Serviço</span>
              </h1>
              <p className="text-sm text-muted-foreground mt-3 leading-relaxed px-2">
                Informe seu <strong className="text-foreground">RE</strong> e o{" "}
                <strong className="text-foreground">ID da escala</strong> para iniciar. Se você já
                começou neste aparelho, o rascunho é retomado automaticamente.
              </p>
            </div>

            <Card variant="elevated" className="relative overflow-hidden">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-px"
                style={{ background: "var(--gradient-primary)" }}
                aria-hidden
              />
              <CardContent className="pt-6">
                <div className="mb-4 rounded-md border border-warning/50 bg-warning/15 p-3 text-xs text-warning-foreground sm:text-sm">
                  <p className="font-semibold">⏰ Preencha durante o serviço, envie apenas ao final.</p>
                  <p className="mt-1 leading-snug">
                    Você pode iniciar agora e continuar depois neste mesmo aparelho. Envie o relatório somente após concluir o serviço — <b>depois de enviado, não é possível editar</b>.
                  </p>
                </div>
                {avisoUnidade && (
                  <div className="mb-4 rounded-md border border-primary/40 bg-primary/10 p-3 text-xs text-primary sm:text-sm">
                    <p className="font-semibold leading-snug">{avisoUnidade}</p>
                  </div>
                )}
                <form onSubmit={handleStart} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="re-responsavel" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Seu RE (responsável)
                    </Label>
                    <Input
                      id="re-responsavel"
                      autoFocus
                      value={reResponsavel}
                      onChange={(ev) => setReResponsavel(ev.target.value)}
                      placeholder="Ex.: 123456-0"
                      autoComplete="off"
                      list="re-historico"
                      disabled={baixandoEscala || restaurandoNuvem}
                      className="h-11"
                    />
                    {reHistorico.length > 0 && (
                      <datalist id="re-historico">
                        {reHistorico.map((r) => <option key={r} value={r} />)}
                      </datalist>
                    )}
                    {reHistorico.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1.5">
                        {reHistorico.slice(0, 3).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setReResponsavel(r)}
                            className="text-xs px-2.5 py-1 rounded-full border border-border bg-muted/50 hover:bg-primary/10 hover:border-primary/40 hover:text-primary transition-colors"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}
                    {reError && <p className="text-xs text-destructive">{reError}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="escala-id" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      ID da Escala
                    </Label>
                    <Input
                      id="escala-id"
                      value={escalaId}
                       onChange={(ev) => {
                         setEscalaId(ev.target.value);
                         setEscalaError(null);
                         setEscalaLiberadaSemCadastro(null);
                       }}
                      placeholder="Ex.: 8585337"
                      inputMode="numeric"
                      autoComplete="off"
                      list="escala-historico"
                      disabled={baixandoEscala || restaurandoNuvem}
                      className="h-11 font-mono"
                    />
                    {escalaHistorico.length > 0 && (
                      <datalist id="escala-historico">
                        {escalaHistorico.map((r) => <option key={r} value={r} />)}
                      </datalist>
                    )}
                    {escalaHistorico.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1.5">
                        {escalaHistorico.slice(0, 5).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setEscalaId(r)}
                            className="text-xs px-2.5 py-1 rounded-full border border-border bg-muted/50 hover:bg-primary/10 hover:border-primary/40 hover:text-primary transition-colors font-mono"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}
                    {escalaError && (
                      <div role="alert" className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <p className="font-medium leading-snug">{escalaError}</p>
                      </div>
                    )}
                  </div>
                  <Button
                    type="submit"
                    variant="hero"
                    size="lg"
                    className="w-full mt-2"
                    disabled={baixandoEscala || restaurandoNuvem || !escalaId.trim() || !reResponsavel.trim()}
                  >
                    {restaurandoNuvem ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Verificando posse…</>
                    ) : baixandoEscala ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Buscando escala…</>
                    ) : (
                      <>Baixar escala e continuar <ArrowRight className="h-4 w-4 ml-1" /></>
                    )}
                  </Button>
                  {escalaLiberadaSemCadastro === escalaId.trim() && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={pularDownload}
                      disabled={baixandoEscala || restaurandoNuvem}
                      className="w-full"
                    >
                      Continuar sem a escala
                    </Button>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>
        ) : (
          <>
            <ResponsavelBanner
              re={reResponsavel}
              sugestoes={sugestoesEscala}
              extras={(form.watch("equipe") ?? [])
                .filter((m) => m?.re)
                .map((m) => ({
                  posto_graduacao: m.posto_graduacao || "",
                  re: m.re || "",
                  nome: m.nome || "",
                }))}
              posseAviso={posseAviso}
              onDismissAviso={() => setPosseAviso(null)}
            />
            <div className="mb-6">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Relatório de Serviço</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Preencha as etapas abaixo. Seu progresso é salvo automaticamente na nuvem — digite o mesmo RE e ID da escala neste aparelho para voltar aqui.
              </p>
            </div>

            {started && reResponsavel && escalaId && (
              <div className="mb-4 flex justify-center">
                <CppPickerButton
                  atual={null}
                  viewerOnly
                  numeroEscala={escalaId ?? undefined}
                  label="Ver CPP"
                  variant="warning"
                  className="w-full border-2 border-warning-foreground/20 shadow-elevated ring-4 ring-warning/25 ring-offset-2 ring-offset-background sm:w-auto"
                />
              </div>
            )}

            <div className="mb-6">
              <StepIndicator
                steps={STEP_LABELS}
                current={step}
                maxReached={maxReached}
                onSelect={(i) => { if (i > 4 && !conferirPoliciaisNasEquipes()) return; setStep(i); }}
              />
            </div>

            <Card>
              <CardContent className="pt-6">
                {(step === 0 || step === 6) && (escalaCadastrada === false || watched.escala_upload_path) && (
                  <div className="mb-4 space-y-3">
                    <AnexarEscalaOpcional codigo={watched.numero_escala} currentPath={watched.escala_upload_path} onUploaded={handleAnexoEscala} onRemove={removerAnexoEscala} descricao="Sem a escala anexada, o envio conterá apenas o relatório; a escala ficará pendente para o administrador." />
                  </div>
                )}
                {step === 0 && <Step1 form={form} classificacaoEscala={classificacaoEscala} />}
                {step === 1 && <EquipeStep form={form} sugestoes={sugestoesEscala} escalaBaixada={sugestoesEscala.length > 0 || !!form.getValues("numero_escala")} />}
                {step === 2 && <Step4 form={form} count={historico.length} />}
                {step === 3 && <Step5 form={form} />}
                {step === 4 && <DistribuicaoStep form={form} integrantes={form.watch("equipe") ?? []} opcoesLocalCpp={opcoesLocalCpp} tipoServicoSelecionado={tipoServicoAtual === "DEJEM" || tipoServicoAtual === "DELEGADA"} grupoEscala={classificacaoEscala?.grupoNome} />}
                {step === 5 && <StepMapa form={form} />}
                {step === 6 && (
                  <div className="space-y-4">
                    <div className="rounded-md border border-warning/50 bg-warning/15 p-3 text-xs text-warning-foreground sm:text-sm">
                      <p className="font-semibold">⚠️ Este é o envio final.</p>
                      <p className="mt-1 leading-snug">
                        Confirme que o serviço já terminou e que todos os dados e assinaturas estão corretos. <b>Após o envio, o relatório não poderá ser editado.</b> Caso precise corrigir algo depois, será necessário solicitar ao administrador a exclusão e refazer o preenchimento (incluindo as assinaturas).
                      </p>
                    </div>
                    <Step9 values={form.getValues()} total={totalEfetivo} onEdit={(i) => setStep(i)} />
                  </div>
                )}

              </CardContent>
            </Card>

            {/* Desktop/tablet footer */}
            <div className="hidden sm:flex flex-wrap items-center justify-between gap-3 mt-6">
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={goBack} disabled={step === 0 || submitting}>
                  <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() => setConfirmCancel(true)}
                  disabled={submitting}
                >
                  Cancelar
                </Button>
              </div>
              {step < STEP_LABELS.length - 1 ? (
                <Button type="button" onClick={goNext} disabled={submitting}>
                  Próximo <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              ) : (
                <Button type="button" onClick={handlePreview} disabled={submitting || previewLoading}>
                  {previewLoading ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando prévia...</>
                  ) : (
                    <><FileText className="h-4 w-4 mr-2" /> Pré-visualizar PDF</>
                  )}
                </Button>
              )}
            </div>

            {/* Mobile sticky footer */}
            <div className="sm:hidden sticky bottom-0 left-0 right-0 z-50 bg-background border-t -mx-4 mt-4">
              <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>

                <Button type="button" variant="outline" size="sm" onClick={goBack} disabled={step === 0 || submitting}>
                  <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
                </Button>
                {step < STEP_LABELS.length - 1 ? (
                  <Button type="button" size="sm" onClick={goNext} disabled={submitting} className="flex-1">
                    Próximo <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                ) : (
                  <Button type="button" size="sm" onClick={handlePreview} disabled={submitting || previewLoading} className="flex-1">
                    {previewLoading ? (
                      <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Gerando prévia...</>
                    ) : (
                      <><FileText className="h-4 w-4 mr-1" /> Pré-visualizar PDF</>
                    )}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 px-2"
                  onClick={() => setConfirmCancel(true)}
                  disabled={submitting}
                  title="Cancelar"
                >
                  <span className="sr-only">Cancelar</span>
                  <span aria-hidden className="text-xs font-medium">X</span>
                </Button>
              </div>
            </div>

            <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Cancelar preenchimento?</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground">
                  Todos os dados preenchidos neste relatório serão descartados e você voltará para a tela inicial onde informa o ID da escala.
                </p>
                <DialogFooter className="gap-2 sm:gap-2">
                  <Button variant="outline" onClick={() => setConfirmCancel(false)}>
                    Continuar preenchendo
                  </Button>
                  <Button variant="destructive" onClick={cancelarPreenchimento}>
                    Sim, cancelar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>


            <Dialog open={previewOpen} onOpenChange={(o) => (o ? setPreviewOpen(true) : closePreview())}>
              <DialogContent className="max-w-5xl w-[98vw] h-[95svh] max-h-[95svh] flex flex-col p-0 gap-0">
                <DialogHeader className="px-3 py-2 border-b">
                  <DialogTitle className="text-sm">Pré-visualização do PDF final</DialogTitle>
                </DialogHeader>
                <div className="flex-1 bg-muted overflow-hidden relative">
                  {previewUrl && <PdfInlineViewer key={previewUrl} url={previewUrl} />}
                </div>

                <DialogFooter className="px-3 py-2 border-t sm:justify-between gap-2 flex-wrap">
                  <Button type="button" variant="outline" size="sm" onClick={closePreview} disabled={submitting}>
                    <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button type="button" size="sm" onClick={() => setConfirmEnvio(true)} disabled={submitting}>
                    {submitting ? (
                      <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Enviando...</>
                    ) : (
                      <><Send className="h-4 w-4 mr-1" /> Confirmar e enviar</>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={confirmEnvio} onOpenChange={(o) => { if (!submitting) setConfirmEnvio(o); }}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-warning-foreground" />
                    Tem certeza que deseja enviar?
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3 text-sm">
                  {!mergedWithEscala && <p role="alert" className="rounded-md border border-warning/50 bg-warning/15 p-3 text-warning-foreground">A escala não foi incluída na prévia. O envio conterá apenas o relatório e ficará pendente para o administrador anexar a escala.</p>}
                  <div className="rounded-md border border-warning/50 bg-warning/15 p-3 text-warning-foreground">
                    <p className="font-semibold">Ao enviar, não será possível editar o relatório.</p>
                    <p className="mt-1 leading-snug">
                      O envio deve ser feito <b>apenas ao final do serviço</b>, com todas as ocorrências e assinaturas já registradas.
                    </p>
                  </div>
                  <p className="text-muted-foreground leading-snug">
                    Se precisar corrigir algo depois, será necessário solicitar ao administrador a exclusão e refazer o preenchimento do zero (incluindo as assinaturas).
                  </p>
                </div>
                <DialogFooter className="gap-2 sm:gap-2">
                  <Button variant="outline" onClick={() => setConfirmEnvio(false)} disabled={submitting}>
                    Voltar e revisar
                  </Button>
                  <Button
                    onClick={async () => {
                      setConfirmEnvio(false);
                      await onSubmit();
                    }}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Enviando...</>
                    ) : (
                      <><Send className="h-4 w-4 mr-1" /> Sim, enviar agora</>
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}
      </main>
    </div>
  );
}

// ---------- Steps ----------

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function Step1({
  form,
  classificacaoEscala,
}: {
  form: UseFormReturn<RelatorioFormData>;
  classificacaoEscala: { tipo: "DEJEM" | "DELEGADA"; grupoNome: string | null } | null;
}) {
  const e = form.formState.errors;
  const tipo = form.watch("tipo_servico");
  const subtipo = form.watch("dejem_subtipo");
  const listarSubtiposFn = useServerFn(listarDejemSubtiposAtivos);
  const numeroEscalaAtual = form.watch("numero_escala");
  const { data: subtiposData } = useQuery({
    queryKey: ["dejem-subtipos-ativos", getUnidadeSlug(), numeroEscalaAtual ?? ""],
    queryFn: () =>
      listarSubtiposFn({
        data: { unidade_slug: getUnidadeSlug(), numero_escala: numeroEscalaAtual || undefined },
      }),
    staleTime: 60_000,
    enabled: tipo === "DEJEM",
  });
  const subtipos = subtiposData?.subtipos ?? [];
  const semCategorias = !!subtiposData && subtipos.length === 0;
  // Sem categoria cadastrada na unidade, o campo não é exigido: usa "DEJEM".
  useEffect(() => {
    if (tipo === "DEJEM" && semCategorias && !subtipo) {
      form.setValue("dejem_subtipo", "DEJEM", { shouldValidate: true });
    }
  }, [tipo, semCategorias, subtipo, form]);
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Tipo de Serviço <span className="text-destructive">*</span></Label>
        {classificacaoEscala ? (
          <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">
                Serviço identificado: {classificacaoEscala.tipo === "DEJEM" ? "DEJEM" : "Atividade Delegada"}
              </p>
              {classificacaoEscala.tipo === "DEJEM" && classificacaoEscala.grupoNome && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Tipo de DEJEM: {classificacaoEscala.grupoNome}
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">Identificado automaticamente pelo ID da escala.</p>
            </div>
          </div>
        ) : (
          <>
            <RadioGroup
              value={tipo || ""}
              onValueChange={(v) => {
                form.setValue("tipo_servico", v as "DEJEM" | "DELEGADA", { shouldValidate: true });
                if (v !== "DEJEM") form.setValue("dejem_subtipo", "", { shouldValidate: true });
              }}
              className="grid grid-cols-2 gap-3"
            >
              <label htmlFor="tipo-dejem" className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${tipo === "DEJEM" ? "border-primary bg-primary/5" : ""}`}>
                <RadioGroupItem id="tipo-dejem" value="DEJEM" />
                <div>
                  <div className="font-medium text-sm">DEJEM</div>
                  <div className="text-xs text-muted-foreground">Delegação Especial</div>
                </div>
              </label>
              <label htmlFor="tipo-del" className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${tipo === "DELEGADA" ? "border-primary bg-primary/5" : ""}`}>
                <RadioGroupItem id="tipo-del" value="DELEGADA" />
                <div>
                  <div className="font-medium text-sm">Delegada</div>
                  <div className="text-xs text-muted-foreground">Atividade Delegada</div>
                </div>
              </label>
            </RadioGroup>
            {!tipo && (
              <p className="text-xs text-muted-foreground">Selecione DEJEM ou Delegada para continuar.</p>
            )}
          </>
        )}
        {e.tipo_servico?.message && (
          <p className="text-xs text-destructive">{e.tipo_servico.message}</p>
        )}
      </div>

      {tipo === "DEJEM" && !classificacaoEscala?.grupoNome && !semCategorias && (
        <Field label="Categoria da escala DEJEM" error={e.dejem_subtipo?.message}>
          <Select value={subtipo || ""} onValueChange={(v) => form.setValue("dejem_subtipo", v, { shouldValidate: true })}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione a categoria" />
            </SelectTrigger>
            <SelectContent>
              {subtipos.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">Carregando…</div>
              ) : (
                subtipos.map((s: { id: string; nome: string }) => (
                  <SelectItem key={s.id} value={s.nome}>{s.nome}</SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
        </Field>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Número da Escala" error={e.numero_escala?.message}>
          <Input {...form.register("numero_escala")} />
        </Field>
        <Field label="OPM" error={e.opm?.message}>
          <Input {...form.register("opm")} />
        </Field>
        <Field label="Data do Serviço" error={e.data_servico?.message}>
          <Input type="date" {...form.register("data_servico")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hora Início" error={e.hora_inicio?.message}>
            <Input type="time" {...form.register("hora_inicio")} />
          </Field>
          <Field label="Hora Término" error={e.hora_termino?.message}>
            <Input type="time" {...form.register("hora_termino")} />
          </Field>
        </div>
        <Field
          label="MAPA FORÇA SICOORDOP (opcional)"
        >
          <Input
            inputMode="numeric"
            maxLength={15}
            placeholder="Somente números"
            {...form.register("mapa_forca", {
              onChange: () => {
                // Etapa 1: campo é opcional. Se houver erro persistido da
                // etapa "Mapa Força", limpa para não confundir o usuário.
                if (form.formState.errors.mapa_forca) {
                  form.clearErrors("mapa_forca");
                }
              },
            })}
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            Você poderá informar/atualizar este número na etapa "Mapa Força".
          </p>
        </Field>
      </div>
    </div>
  );
}

function StepMapa({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  const e = form.formState.errors;
  const indisponivel = !!form.watch("sicoordop_indisponivel");
  const historicoAtual = form.watch("historico") ?? "";
  const baseRef = useRef<string | null>(null);
  const [motivo, setMotivo] = useState<string>("");

  // Inicialização/rehidratação ao remontar: se o toggle já estiver ligado
  // e não sabemos qual era o histórico "base", assumimos base="" e tratamos
  // o histórico atual como motivo — assim o usuário pode continuar editando.
  useEffect(() => {
    if (indisponivel && baseRef.current === null) {
      baseRef.current = "";
      setMotivo(historicoAtual);
    }
    if (!indisponivel && baseRef.current !== null) {
      baseRef.current = null;
      setMotivo("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indisponivel]);

  const justificativaOk = motivo.trim().length >= 10;

  function combinar(base: string, extra: string) {
    const b = (base ?? "").trim();
    const x = (extra ?? "").trim();
    if (!b) return x;
    if (!x) return b;
    return `${b}\n${x}`;
  }

  function toggleIndisponivel() {
    const novo = !indisponivel;
    form.setValue("sicoordop_indisponivel", novo, { shouldDirty: true, shouldValidate: true });
    if (novo) {
      baseRef.current = historicoAtual;
      setMotivo("");
      form.setValue("mapa_forca", "", { shouldDirty: true, shouldValidate: true });
      form.setValue("protocolo_resultado", "", { shouldDirty: true, shouldValidate: true });
    } else {
      const base = baseRef.current ?? "";
      form.setValue("historico", base, { shouldDirty: true, shouldValidate: true });
      baseRef.current = null;
      setMotivo("");
    }
  }

  function onMotivoChange(v: string) {
    setMotivo(v);
    const base = baseRef.current ?? "";
    form.setValue("historico", combinar(base, v), { shouldDirty: true, shouldValidate: true });
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold">MAPA FORÇA e PROTOCOLO DE RESULTADO</h3>
        <p className="text-sm text-muted-foreground">
          Informe os números do MAPA FORÇA SICOORDOP e do PROTOCOLO DE RESULTADO.
          Ambos são obrigatórios e aparecerão no PDF do relatório.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          label="MAPA FORÇA SICOORDOP *"
          error={e.mapa_forca?.message}
        >
          <Input
            inputMode="numeric"
            maxLength={15}
            placeholder="Somente números"
            disabled={indisponivel}
            {...form.register("mapa_forca")}
          />
        </Field>
        <Field
          label="PROTOCOLO DE RESULTADO *"
          error={e.protocolo_resultado?.message}
        >
          <Input
            inputMode="numeric"
            maxLength={15}
            placeholder="Somente números"
            disabled={indisponivel}
            {...form.register("protocolo_resultado")}
          />
        </Field>
      </div>

      <div className="rounded-lg border p-3 space-y-3">
        {indisponivel ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive bg-destructive/10 p-3">
            <p className="text-sm font-semibold text-destructive">SICOORDOP marcado como INDISPONÍVEL</p>
            <Button type="button" variant="outline" size="sm" onClick={toggleIndisponivel}>Reativar campos</Button>
          </div>
        ) : (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="outline" className="h-auto min-h-10 whitespace-normal text-left">
                <AlertTriangle className="text-warning" /> Marcar SICOORDOP como indisponível
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Marcar SICOORDOP como indisponível?</AlertDialogTitle>
                <AlertDialogDescription>Os campos MAPA FORÇA e PROTOCOLO serão bloqueados e você precisará descrever o motivo.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={toggleIndisponivel}>Marcar como indisponível</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {indisponivel && (
          <div className="text-xs space-y-2">
            <p className="text-destructive font-medium">
              Os campos MAPA FORÇA e PROTOCOLO foram bloqueados.
            </p>
            <p className="text-muted-foreground">
              Descreva abaixo o motivo da indisponibilidade do SICOORDOP (mínimo 10 caracteres). O texto
              será adicionado automaticamente ao{" "}
              <span className="font-medium text-foreground">Histórico do Serviço (Etapa 4)</span> —
              se já houver texto no histórico, esta descrição entra em uma nova linha após o conteúdo existente.
            </p>
            <Textarea
              rows={4}
              maxLength={HISTORICO_MAX}
              placeholder="Ex.: SICOORDOP fora do ar entre 10h e 12h por manutenção do sistema..."
              value={motivo}
              onChange={(ev) => onMotivoChange(ev.target.value)}
            />
            <p className={justificativaOk ? "text-emerald-600" : "text-destructive"}>
              Justificativa atual: {motivo.trim().length} caracteres{" "}
              {justificativaOk ? "✓" : "— mínimo 10"}
            </p>
            {e.historico?.message && (
              <p className="text-destructive">{e.historico.message}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


function Step4({ form, count }: { form: UseFormReturn<RelatorioFormData>; count: number }) {
  const err = form.formState.errors.historico?.message;
  const seiErr = form.formState.errors.processo_sei?.message;
  const equipe = form.watch("equipe") ?? [];
  const ausentes = equipe.filter((m) => m.ausente);
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">Histórico das atividades desenvolvidas</h3>
        <p className="text-sm text-muted-foreground">
          Descreva as principais ocorrências e atividades do serviço.
        </p>
        <p className="mt-2 text-sm font-medium text-foreground">
          HAVENDO FALTA OU ATRASO NA PRESENTE ESCALA, DEVERÁ O POLICIAL MAIS ANTIGO, CONFECCIONAR PARTE VIA SEI, TRÂMITANDO AO CHEFE DO P3, MESA Nº 607078340, CONSTANDO O NOME DO FALTOSO, O ID DA ESCALA E O MOTIVO PELO QUAL O MILITAR NÃO COMPARECEU. CONSTAR O Nº DO PROCESSO SEI, ALÉM DE DAR CIÊNCIA DO FATO AO CFP.
        </p>
      </div>

      <div className="space-y-1.5 rounded-lg border p-3 bg-card">
        <Label htmlFor="processo-sei">
          Processo SEI Nº (parte via SEI){" "}
          {ausentes.length > 0 && <span className="text-destructive">*</span>}
        </Label>
        <Input
          id="processo-sei"
          placeholder="Ex.: 2026-0.000.000/0000-00"
          maxLength={PROCESSO_SEI_MAX}
          {...form.register("processo_sei")}
        />
        {ausentes.length > 0 ? (
          <p className="text-xs text-destructive">
            {ausentes.length === 1
              ? "1 integrante marcado como ausente — informe o Processo SEI da parte confeccionada."
              : `${ausentes.length} integrantes marcados como ausentes — informe o Processo SEI da parte confeccionada.`}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Opcional. Se preencher, o número aparece no PDF em frente a &quot;PROCESSO SEI Nº :&quot;.
          </p>
        )}
        {seiErr && <p className="text-xs text-destructive">{seiErr}</p>}
      </div>

      <div>
        <Textarea rows={10} maxLength={HISTORICO_MAX} {...form.register("historico")} />
        <div className="flex justify-between text-xs mt-1">
          <span className={err ? "text-destructive" : "text-muted-foreground"}>
            {err ?? "Descreva as atividades do serviço"}
          </span>
          <span className={count > HISTORICO_MAX ? "text-destructive" : "text-muted-foreground"}>
            {count}/{HISTORICO_MAX}
          </span>
        </div>
      </div>
    </div>
  );
}

function Step5({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  const obs = form.watch("observacoes") ?? "";
  const err = form.formState.errors.observacoes?.message;
  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-semibold uppercase text-sm">CONSTAR QUALQUER ALTERAÇÃO OU REMANEJAMENTO DAS EQUIPES REALIZADO NO DECORRER DO TURNO</h3>
        <p className="text-sm text-muted-foreground whitespace-pre-line">{"\n"}</p>
      </div>
      <Textarea rows={8} maxLength={OBSERVACOES_MAX} {...form.register("observacoes")} />
      <div className="flex justify-between text-xs">
        <span className={err ? "text-destructive" : "text-muted-foreground"}>
          {err ?? "Campo opcional — cabe em uma caixa de tamanho fixo no PDF."}
        </span>
        <span className={obs.length > OBSERVACOES_MAX ? "text-destructive" : "text-muted-foreground"}>
          {obs.length}/{OBSERVACOES_MAX}
        </span>
      </div>
    </div>
  );
}


function ReviewSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-semibold text-sm">{title}</h4>
        <Button type="button" size="sm" variant="ghost" onClick={onEdit}>
          Editar
        </Button>
      </div>
      <div className="text-sm space-y-1">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="col-span-2 font-medium">{value || "—"}</span>
    </div>
  );
}

function Step9({
  values,
  total,
  onEdit,
}: {
  values: RelatorioFormData;
  total: number;
  onEdit: (step: number) => void;
}) {
  const assinadosCount = values.equipe.filter((m) => (m.assinatura_png ?? "").length > 50).length;
  const distribuicaoAgrupada = values.distribuicao.reduce<Array<{
    key: string;
    tipo: "VIATURA_4_RODAS" | "MOTOS";
    itens: typeof values.distribuicao;
  }>>((grupos, item, index) => {
    const tipo = item.tipo_equipe === "MOTOS" ? "MOTOS" : "VIATURA_4_RODAS";
    const key = tipo === "MOTOS" ? (item.grupo_equipe ?? `moto-${index}`) : `viatura-${index}`;
    const existente = grupos.find((grupo) => grupo.key === key);
    if (existente) existente.itens.push(item);
    else grupos.push({ key, tipo, itens: [item] });
    return grupos;
  }, []);
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">Revisão Final</h3>
        <p className="text-sm text-muted-foreground">
          Confira as informações antes de gerar a prévia. Você pode voltar a qualquer etapa.
        </p>
      </div>

      <ReviewSection title="1. Identificação" onEdit={() => onEdit(0)}>
        <Row label="Tipo de Serviço" value={values.tipo_servico === "DEJEM" ? "DEJEM" : "Atividade Delegada"} />
        <Row label="Número da Escala" value={values.numero_escala} />
        <Row label="OPM" value={values.opm} />
        <Row label="Data" value={values.data_servico} />
        <Row label="Horário" value={`${values.hora_inicio} – ${values.hora_termino}`} />
      </ReviewSection>

      <ReviewSection title="2. Equipe" onEdit={() => onEdit(1)}>
        <div className="space-y-2">
          {values.equipe.map((m, i) => (
            <div key={i} className="text-xs bg-muted rounded p-2 flex items-center justify-between gap-3">
              <div>
                <div className="font-medium">{m.posto_graduacao} {m.re} — {m.nome}</div>
                <div className="text-muted-foreground">{m.telefone}</div>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${((m.assinatura_png ?? "").length > 50) ? "bg-primary/10 text-primary" : "bg-muted-foreground/10 text-muted-foreground"}`}>
                {((m.assinatura_png ?? "").length > 50) ? "Assinado" : "Sem assinatura"}
              </span>
            </div>
          ))}
          <p className="text-xs text-muted-foreground mt-2">
            {assinadosCount} de {values.equipe.length} integrantes com assinatura digital.
          </p>
        </div>
      </ReviewSection>

      <ReviewSection title="3. Histórico" onEdit={() => onEdit(2)}>
        <p className="whitespace-pre-wrap text-xs">{values.historico}</p>
      </ReviewSection>

      <ReviewSection title="4. Observações" onEdit={() => onEdit(3)}>
        <p className="whitespace-pre-wrap text-xs">{values.observacoes || "—"}</p>
      </ReviewSection>

      <ReviewSection title="5. Distribuição do Efetivo" onEdit={() => onEdit(4)}>
        <div className="space-y-2">
          {distribuicaoAgrupada.map((grupo, grupoIndex) => (
            <div key={grupo.key} className="rounded bg-muted p-2 text-xs">
              <div className="mb-1 font-semibold">Equipe {grupoIndex + 1} · {grupo.tipo === "MOTOS" ? "Motos" : "Viatura 4 rodas"}</div>
              {grupo.itens.map((d, itemIndex) => (
                <div key={`${grupo.key}-${itemIndex}`} className="py-0.5">
                  <span className="font-medium">{grupo.tipo === "MOTOS" ? `Moto ${itemIndex + 1}` : "Viatura"}: {d.viatura}</span> — {d.equipe} — {d.local}
                </div>
              ))}
            </div>
          ))}
        </div>
      </ReviewSection>

      <ReviewSection title="6. Mapa Força / Protocolo" onEdit={() => onEdit(5)}>
        {values.sicoordop_indisponivel ? (
          <Row label="Status" value="SICOORDOP INDISPONÍVEL — justificado nas observações" />
        ) : (
          <>
            <Row label="MAPA FORÇA SICOORDOP" value={values.mapa_forca} />
            <Row label="PROTOCOLO DE RESULTADO" value={values.protocolo_resultado} />
          </>
        )}
      </ReviewSection>



      <div className="rounded-lg border bg-card p-4 text-sm text-card-foreground">
        Ao clicar em <span className="font-semibold">Pré-visualizar PDF</span>, o sistema
        gera um único documento contendo a escala (com sua assinatura no campo do Comandante) e o relatório
        preenchido com todas as assinaturas capturadas.
      </div>
    </div>
  );
}
