import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, BookOpen, FileText, Loader2, Send, Shield, Upload } from "lucide-react";
import { toast } from "sonner";


import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";


import { StepIndicator } from "@/components/relatorio/step-indicator";
import { DistribuicaoStep, EquipeStep } from "@/components/relatorio/dynamic-tables";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { buscarEscalaPorCodigo } from "@/lib/escalas.functions";
import { listarDejemSubtiposAtivos } from "@/lib/dejem-subtipos.functions";

import {
  defaultRelatorio,
  relatorioSchema,
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
  step7Schema,
  STORAGE_KEY,
  type RelatorioFormData,
} from "@/lib/relatorio-schema";

export const Route = createFileRoute("/novo-relatorio/")({
  ssr: false,
  component: NovoRelatorio,
});

const STEP_LABELS = [
  "Identificação",
  "Efetivo",
  "Equipe",
  "Histórico",
  "Observações",
  "Distribuição",
  "Responsáveis",
  "Anexos",
  "Revisão",
];

const STEP_SCHEMAS = [
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
  step5Schema,
  step6Schema,
  step7Schema,
];

const STEP_FIELDS: Array<(keyof RelatorioFormData)[]> = [
  ["tipo_servico", "dejem_subtipo", "numero_escala", "opm", "data_servico", "hora_inicio", "hora_termino"],
  ["oficiais", "pracas", "viaturas_4_rodas", "viaturas_2_rodas"],
  ["equipe"],
  ["historico"],
  ["observacoes"],
  ["distribuicao"],
  ["chefe_escala_posto", "chefe_escala_nome"],
];

const TUTORIAL_STEPS = [
  {
    number: 1,
    text: "Para preencher o relatório, siga as instruções abaixo.",
  },
  {
    number: 2,
    text: "Coloque o ID de sua escala e baixe o PDF de sua escala.",
  },
  {
    number: 3,
    text: "Após isso, utilize o app Gov.br para assinar esse documento e anexe-o no final.",
  },
  {
    number: 4,
    text: "Siga o passo a passo e preencha os dados a seguir.",
  },
];

function TutorialBanner() {
  return (
    <div className="mb-6 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-primary grid h-8 w-8 place-items-center shrink-0 text-primary-foreground">
          <BookOpen className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h2 className="text-sm sm:text-base font-semibold">Como enviar seu relatório</h2>
          <ol className="mt-3 grid gap-2 text-sm text-muted-foreground">
            {TUTORIAL_STEPS.map((item) => (
              <li key={item.number} className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground">
                  {item.number}
                </span>
                <span>{item.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

function loadDraft(): RelatorioFormData {
  if (typeof window === "undefined") return defaultRelatorio;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultRelatorio;
    const parsed = JSON.parse(raw);
    return { ...defaultRelatorio, ...parsed };
  } catch {
    return defaultRelatorio;
  }
}

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 60);
}

function NovoRelatorio() {
  const navigate = useNavigate();
  const [started, setStarted] = useState(false);
  const [escalaId, setEscalaId] = useState("");
  const [escalaError, setEscalaError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);


  const form = useForm<RelatorioFormData>({
    resolver: zodResolver(relatorioSchema),
    defaultValues: defaultRelatorio,
    mode: "onBlur",
  });

  const [askContinue, setAskContinue] = useState(false);

  // Ao abrir: pergunta se quer iniciar nova escala ou continuar rascunho existente
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      setAskContinue(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startNew() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    form.reset(defaultRelatorio);
    setEscalaId("");
    setPdfFile(null);
    setStep(0);
    setMaxReached(0);
    setAskContinue(false);
  }

  function continueDraft() {
    const draft = loadDraft();
    form.reset(draft);
    if (draft.numero_escala) setEscalaId(draft.numero_escala);
    setAskContinue(false);
  }

  const [baixandoEscala, setBaixandoEscala] = useState(false);
  const buscarEscalaFn = useServerFn(buscarEscalaPorCodigo);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    const v = escalaId.trim();
    if (!v) {
      setEscalaError("Informe o número/ID da escala para continuar.");
      return;
    }
    setEscalaError(null);
    form.setValue("numero_escala", v, { shouldValidate: false });
    setBaixandoEscala(true);
    try {
      const res = await buscarEscalaFn({ data: { codigo: v } });
      window.open(res.signed_url, "_blank");
      toast.success(`Escala ${res.nome_arquivo} pronta para baixar`);
      setStarted(true);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBaixandoEscala(false);
    }
  }

  function pularDownload() {
    const v = escalaId.trim();
    if (!v) {
      setEscalaError("Informe o número/ID da escala para continuar.");
      return;
    }
    setEscalaError(null);
    form.setValue("numero_escala", v, { shouldValidate: false });
    setStarted(true);
  }


  // Save draft on change
  const watched = form.watch();
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(watched));
      } catch {
        /* ignore */
      }
    }, 300);
    return () => clearTimeout(t);
  }, [watched]);

  const oficiais = Number(form.watch("oficiais")) || 0;
  const pracas = Number(form.watch("pracas")) || 0;
  const totalEfetivo = oficiais + pracas;

  const historico = form.watch("historico") ?? "";

  async function goNext() {
    if (step < STEP_SCHEMAS.length) {
      const fields = STEP_FIELDS[step];
      const ok = await form.trigger(fields as never);
      if (!ok) return;
    }
    if (step === 7) {
      if (!pdfFile) {
        setPdfError("Envie o PDF da escala assinada");
        return;
      }
    }
    const next = Math.min(step + 1, STEP_LABELS.length - 1);
    setStep(next);
    setMaxReached((m) => Math.max(m, next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goBack() {
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleFile(f: File | null) {
    setPdfError(null);
    if (!f) {
      setPdfFile(null);
      return;
    }
    if (f.type !== "application/pdf") {
      setPdfError("Apenas arquivos PDF são aceitos.");
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      setPdfError("O arquivo excede 20 MB.");
      return;
    }
    setPdfFile(f);
  }

  async function handlePreview() {
    const parsed = relatorioSchema.safeParse(form.getValues());
    if (!parsed.success) {
      toast.error("Existem campos inválidos. Revise as etapas.");
      return;
    }
    if (!pdfFile) {
      toast.error("PDF da escala assinada é obrigatório.");
      setStep(7);
      return;
    }
    setPreviewLoading(true);
    try {
      const v = parsed.data;
      const { previewRelatorioPdf } = await import("@/lib/relatorio.functions");
      const { pdf_base64 } = await previewRelatorioPdf({
        data: {
          tipo_servico: v.tipo_servico,
          dejem_subtipo: v.dejem_subtipo || "",
          numero_escala: v.numero_escala,
          opm: v.opm,
          data_servico: v.data_servico,
          hora_inicio: v.hora_inicio,
          hora_termino: v.hora_termino,
          oficiais: v.oficiais,
          pracas: v.pracas,
          viaturas_4_rodas: v.viaturas_4_rodas,
          viaturas_2_rodas: v.viaturas_2_rodas,
          historico: v.historico,
          observacoes: v.observacoes || null,
          chefe_escala_posto: v.chefe_escala_posto,
          chefe_escala_nome: v.chefe_escala_nome,
          equipe: v.equipe,
          distribuicao: v.distribuicao,
        },
      });
      const bin = atob(pdf_base64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const blob = new Blob([arr], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(url);
      setPreviewOpen(true);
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

    // Final validation
    const parsed = relatorioSchema.safeParse(form.getValues());
    if (!parsed.success) {
      toast.error("Existem campos inválidos. Revise as etapas.");
      return;
    }
    if (!pdfFile) {
      toast.error("PDF da escala assinada é obrigatório.");
      setStep(7);
      return;
    }
    setSubmitting(true);
    const values = parsed.data;
    try {
      // 1. Upload PDF
      const safeName = `${crypto.randomUUID()}-${slugify(pdfFile.name.replace(/\.pdf$/i, ""))}.pdf`;
      const path = `public/${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("escalas_assinadas")
        .upload(path, pdfFile, { contentType: "application/pdf", upsert: false });
      if (upErr) throw new Error(`Falha no upload: ${upErr.message}`);

      // 2. Save report and generate official PDF securely on the backend.
      const { submitRelatorio } = await import("@/lib/relatorio.functions");
      const { codigo, enviado_em: enviadoEm, protocolo } = await submitRelatorio({
        data: { relatorio: values, escalaPath: path },
      });

      // 3. Clear draft
      localStorage.removeItem(STORAGE_KEY);

      // 4. Navigate to success
      navigate({
        to: "/novo-relatorio/sucesso",
        search: { codigo, enviado_em: enviadoEm, protocolo: protocolo ?? undefined },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro desconhecido";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/novo-relatorio" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary grid place-items-center text-primary-foreground">
              <Shield className="h-4 w-4" />
            </div>
            <span className="font-semibold text-sm sm:text-base">Portal DEJEM/Delegada</span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link to="/auth">
              <Shield className="h-4 w-4 mr-1.5" /> Área do Administrador
            </Link>
          </Button>
        </div>
      </header>

      <Dialog open={askContinue} onOpenChange={() => { /* bloqueado até escolher */ }}>
        <DialogContent className="max-w-md" onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Iniciar nova escala?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Existe um rascunho salvo neste dispositivo. Deseja iniciar uma nova
            escala com os campos em branco ou continuar de onde parou?
          </p>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={continueDraft}>
              Continuar rascunho
            </Button>
            <Button onClick={startNew}>Iniciar nova escala</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <main className="max-w-4xl mx-auto px-4 py-6 sm:py-10">
        {!askContinue && <TutorialBanner />}
        {askContinue ? null : !started ? (
          <div className="max-w-md mx-auto mt-6 sm:mt-16">
            <div className="mb-6 text-center">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Iniciar Relatório de Serviço
              </h1>
              <p className="text-sm text-muted-foreground mt-2">
                Digite o ID da sua escala. O PDF será baixado automaticamente e o preenchimento começa em seguida.
              </p>
            </div>
            <Card>
              <CardContent className="pt-6">
                <form onSubmit={handleStart} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="escala-id">ID da Escala</Label>
                    <Input
                      id="escala-id"
                      autoFocus
                      value={escalaId}
                      onChange={(ev) => setEscalaId(ev.target.value)}
                      placeholder="Ex.: 8585337"
                      inputMode="numeric"
                      autoComplete="off"
                      disabled={baixandoEscala}
                    />
                    {escalaError && (
                      <p className="text-xs text-destructive">{escalaError}</p>
                    )}
                  </div>
                  <Button type="submit" className="w-full" disabled={baixandoEscala || !escalaId.trim()}>
                    {baixandoEscala ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Buscando escala…</>
                    ) : (
                      <>Baixar escala e continuar <ArrowRight className="h-4 w-4 ml-2" /></>
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={pularDownload}
                    disabled={baixandoEscala}
                    className="w-full text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
                  >
                    Continuar sem baixar
                  </button>
                </form>
              </CardContent>
            </Card>
          </div>

        ) : (
          <>
        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Relatório de Serviço
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Preencha as etapas abaixo. Seus dados ficam salvos neste dispositivo até o envio.
          </p>
        </div>


        <div className="mb-6">
          <StepIndicator
            steps={STEP_LABELS}
            current={step}
            maxReached={maxReached}
            onSelect={(i) => setStep(i)}
          />
        </div>

        <Card>
          <CardContent className="pt-6">
            {step === 0 && <Step1 form={form} />}
            {step === 1 && <Step2 form={form} total={totalEfetivo} />}
            {step === 2 && <EquipeStep form={form} />}
            {step === 3 && <Step4 form={form} count={historico.length} />}
            {step === 4 && <Step5 form={form} />}
            {step === 5 && <DistribuicaoStep form={form} />}
            {step === 6 && <Step7 form={form} />}
            {step === 7 && (
              <Step8
                pdfFile={pdfFile}
                pdfError={pdfError}
                inputRef={fileInputRef}
                onChange={handleFile}
              />
            )}
            {step === 8 && (
              <Step9
                values={form.getValues()}
                pdfFile={pdfFile}
                total={totalEfetivo}
                onEdit={(i) => setStep(i)}
              />
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-between gap-3 mt-6">
          <Button
            type="button"
            variant="outline"
            onClick={goBack}
            disabled={step === 0 || submitting}
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
          </Button>
          {step < STEP_LABELS.length - 1 ? (
            <Button type="button" onClick={goNext} disabled={submitting}>
              Próximo <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <Button type="button" onClick={handlePreview} disabled={submitting || previewLoading}>
              {previewLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Gerando prévia...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4 mr-2" /> Pré-visualizar PDF
                </>
              )}
            </Button>
          )}
        </div>

        <Dialog open={previewOpen} onOpenChange={(o) => (o ? setPreviewOpen(true) : closePreview())}>
          <DialogContent className="max-w-5xl w-[95vw] h-[90vh] flex flex-col p-0 gap-0">
            <DialogHeader className="px-6 py-4 border-b">
              <DialogTitle>Pré-visualização do Relatório</DialogTitle>
              <p className="text-xs text-muted-foreground">
                Confira o documento antes de enviar. Você ainda pode voltar e editar.
              </p>
            </DialogHeader>
            <div className="flex-1 bg-muted overflow-hidden">
              {previewUrl && (
                <iframe
                  src={previewUrl}
                  title="Pré-visualização do PDF"
                  className="w-full h-full border-0"
                />
              )}
            </div>
            <DialogFooter className="px-6 py-4 border-t sm:justify-between gap-2">
              <Button type="button" variant="outline" onClick={closePreview} disabled={submitting}>
                <ArrowLeft className="h-4 w-4 mr-2" /> Voltar e editar
              </Button>
              <Button
                type="button"
                onClick={async () => {
                  await onSubmit();
                }}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Enviando...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" /> Confirmar e enviar
                  </>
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

function Step1({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  const e = form.formState.errors;
  const tipo = form.watch("tipo_servico");
  const subtipo = form.watch("dejem_subtipo");
  const listarSubtiposFn = useServerFn(listarDejemSubtiposAtivos);
  const { data: subtiposData } = useQuery({
    queryKey: ["dejem-subtipos-ativos"],
    queryFn: () => listarSubtiposFn({}),
    staleTime: 60_000,
    enabled: tipo === "DEJEM",
  });
  const subtipos = subtiposData?.subtipos ?? [];
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>Tipo de Serviço</Label>
        <RadioGroup
          value={tipo}
          onValueChange={(v) => {
            form.setValue("tipo_servico", v as "DEJEM" | "DELEGADA", { shouldValidate: true });
            if (v !== "DEJEM") form.setValue("dejem_subtipo", "", { shouldValidate: true });
          }}
          className="grid grid-cols-2 gap-3"
        >
          <label
            htmlFor="tipo-dejem"
            className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${
              tipo === "DEJEM" ? "border-primary bg-primary/5" : ""
            }`}
          >
            <RadioGroupItem id="tipo-dejem" value="DEJEM" />
            <div>
              <div className="font-medium text-sm">DEJEM</div>
              <div className="text-xs text-muted-foreground">Delegação Especial</div>
            </div>
          </label>
          <label
            htmlFor="tipo-del"
            className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${
              tipo === "DELEGADA" ? "border-primary bg-primary/5" : ""
            }`}
          >
            <RadioGroupItem id="tipo-del" value="DELEGADA" />
            <div>
              <div className="font-medium text-sm">Delegada</div>
              <div className="text-xs text-muted-foreground">Atividade Delegada</div>
            </div>
          </label>
        </RadioGroup>
      </div>

      {tipo === "DEJEM" && (
        <Field label="Categoria da escala DEJEM" error={e.dejem_subtipo?.message}>
          <Select
            value={subtipo || ""}
            onValueChange={(v) => form.setValue("dejem_subtipo", v, { shouldValidate: true })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Selecione a categoria" />
            </SelectTrigger>
            <SelectContent>
              {subtipos.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">Carregando…</div>
              ) : (
                subtipos.map((s: { id: string; nome: string }) => (
                  <SelectItem key={s.id} value={s.nome}>
                    {s.nome}
                  </SelectItem>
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
      </div>
    </div>
  );
}

function Step2({
  form,
  total,
}: {
  form: UseFormReturn<RelatorioFormData>;
  total: number;
}) {
  const e = form.formState.errors;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Quantidade de Oficiais" error={e.oficiais?.message}>
          <Input type="number" min={0} {...form.register("oficiais")} />
        </Field>
        <Field label="Quantidade de Praças" error={e.pracas?.message}>
          <Input type="number" min={0} {...form.register("pracas")} />
        </Field>
      </div>
      <div className="rounded-lg border bg-primary/5 p-4 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">
            Total do Efetivo
          </div>
          <div className="text-2xl font-bold text-primary">{total}</div>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Viaturas 4 Rodas" error={e.viaturas_4_rodas?.message}>
          <Input type="number" min={0} {...form.register("viaturas_4_rodas")} />
        </Field>
        <Field label="Viaturas 2 Rodas" error={e.viaturas_2_rodas?.message}>
          <Input type="number" min={0} {...form.register("viaturas_2_rodas")} />
        </Field>
      </div>
    </div>
  );
}

function Step4({
  form,
  count,
}: {
  form: UseFormReturn<RelatorioFormData>;
  count: number;
}) {
  const err = form.formState.errors.historico?.message;
  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-semibold">Histórico das atividades desenvolvidas</h3>
        <p className="text-sm text-muted-foreground">
          Descreva as principais ocorrências e atividades do serviço.
        </p>
      </div>
      <Textarea rows={10} {...form.register("historico")} />
      <div className="flex justify-between text-xs">
        <span className={err ? "text-destructive" : "text-muted-foreground"}>
          {err ?? "Mínimo 50 caracteres"}
        </span>
        <span className={count < 50 ? "text-muted-foreground" : "text-primary font-medium"}>
          {count} caracteres
        </span>
      </div>
    </div>
  );
}

function Step5({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-semibold">Observações e Sugestões</h3>
        <p className="text-sm text-muted-foreground">Campo opcional.</p>
      </div>
      <Textarea rows={8} {...form.register("observacoes")} />
    </div>
  );
}

function Step7({ form }: { form: UseFormReturn<RelatorioFormData> }) {
  const e = form.formState.errors;
  const equipe = form.watch("equipe") ?? [];
  const chefeNome = form.watch("chefe_escala_nome");
  const chefePosto = form.watch("chefe_escala_posto");

  const options = equipe
    .map((i, idx) => ({ ...i, idx }))
    .filter((i) => i.nome.trim() && i.posto_graduacao.trim());

  const selectedValue =
    chefeNome && chefePosto
      ? options.find((o) => o.nome === chefeNome && o.posto_graduacao === chefePosto)?.idx.toString() ?? ""
      : "";

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h3 className="font-semibold">Chefe de Escala</h3>
        <p className="text-sm text-muted-foreground">
          Selecione um integrante da equipe cadastrada na etapa anterior.
        </p>
        <Select
          value={selectedValue}
          onValueChange={(v) => {
            const item = options.find((o) => o.idx.toString() === v);
            if (item) {
              form.setValue("chefe_escala_nome", item.nome, { shouldValidate: true });
              form.setValue("chefe_escala_posto", item.posto_graduacao, { shouldValidate: true });
            }
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder={options.length ? "Selecione o Chefe de Escala" : "Cadastre integrantes na etapa Equipe"} />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.idx} value={o.idx.toString()}>
                {o.posto_graduacao} {o.re} — {o.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {(e.chefe_escala_nome?.message || e.chefe_escala_posto?.message) && (
          <p className="text-xs text-destructive">
            {e.chefe_escala_nome?.message || e.chefe_escala_posto?.message}
          </p>
        )}
      </div>
    </div>
  );
}


function Step8({
  pdfFile,
  pdfError,
  inputRef,
  onChange,
}: {
  pdfFile: File | null;
  pdfError: string | null;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (f: File | null) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">Escala Assinada (PDF)</h3>
        <p className="text-sm text-muted-foreground">
          Envie o PDF da escala assinada. Máximo 20 MB.
        </p>
      </div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:bg-accent/50 transition-colors"
      >
        <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
        <p className="text-sm font-medium">
          {pdfFile ? "Alterar arquivo" : "Clique para selecionar o PDF"}
        </p>
        <p className="text-xs text-muted-foreground mt-1">Apenas .pdf, até 20 MB</p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        />
      </div>
      {pdfFile && (
        <div className="flex items-center gap-3 rounded-lg border p-3 bg-primary/5">
          <FileText className="h-5 w-5 text-primary flex-shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium truncate">{pdfFile.name}</div>
            <div className="text-xs text-muted-foreground">
              {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB
            </div>
          </div>
        </div>
      )}
      {pdfError && <p className="text-sm text-destructive">{pdfError}</p>}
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
  pdfFile,
  total,
  onEdit,
}: {
  values: RelatorioFormData;
  pdfFile: File | null;
  total: number;
  onEdit: (step: number) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">Revisão Final</h3>
        <p className="text-sm text-muted-foreground">
          Confira as informações antes de enviar. Você pode voltar a qualquer etapa.
        </p>
      </div>

      <ReviewSection title="1. Identificação" onEdit={() => onEdit(0)}>
        <Row
          label="Tipo de Serviço"
          value={values.tipo_servico === "DEJEM" ? "DEJEM" : "Atividade Delegada"}
        />
        <Row label="Número da Escala" value={values.numero_escala} />
        <Row label="OPM" value={values.opm} />
        <Row label="Data" value={values.data_servico} />
        <Row label="Horário" value={`${values.hora_inicio} – ${values.hora_termino}`} />
      </ReviewSection>

      <ReviewSection title="2. Efetivo" onEdit={() => onEdit(1)}>
        <Row label="Oficiais" value={values.oficiais} />
        <Row label="Praças" value={values.pracas} />
        <Row label="Total" value={total} />
        <Row label="Viaturas 4 rodas" value={values.viaturas_4_rodas} />
        <Row label="Viaturas 2 rodas" value={values.viaturas_2_rodas} />
      </ReviewSection>

      <ReviewSection title="3. Equipe" onEdit={() => onEdit(2)}>
        <div className="space-y-2">
          {values.equipe.map((m, i) => (
            <div key={i} className="text-xs bg-muted rounded p-2">
              <div className="font-medium">
                {m.posto_graduacao} {m.re} — {m.nome}
              </div>
              <div className="text-muted-foreground">{m.telefone}</div>
            </div>
          ))}
        </div>
      </ReviewSection>

      <ReviewSection title="4. Histórico" onEdit={() => onEdit(3)}>
        <p className="whitespace-pre-wrap text-xs">{values.historico}</p>
      </ReviewSection>

      <ReviewSection title="5. Observações" onEdit={() => onEdit(4)}>
        <p className="whitespace-pre-wrap text-xs">{values.observacoes || "—"}</p>
      </ReviewSection>

      <ReviewSection title="6. Distribuição do Efetivo" onEdit={() => onEdit(5)}>
        <div className="space-y-2">
          {values.distribuicao.map((d, i) => (
            <div key={i} className="text-xs bg-muted rounded p-2">
              <span className="font-medium">{d.viatura}</span> — {d.equipe} — {d.local}
            </div>
          ))}
        </div>
      </ReviewSection>

      <ReviewSection title="7. Responsáveis" onEdit={() => onEdit(6)}>
        <Row
          label="Chefe de Escala"
          value={`${values.chefe_escala_posto} ${values.chefe_escala_nome}`}
        />

      </ReviewSection>

      <ReviewSection title="8. Anexo" onEdit={() => onEdit(7)}>
        {pdfFile ? (
          <div className="flex items-center gap-2 text-xs">
            <FileText className="h-4 w-4 text-primary" />
            <span className="truncate">{pdfFile.name}</span>
            <span className="text-muted-foreground">
              ({(pdfFile.size / (1024 * 1024)).toFixed(2)} MB)
            </span>
          </div>
        ) : (
          <span className="text-destructive text-xs">Nenhum arquivo anexado</span>
        )}
      </ReviewSection>
    </div>
  );
}

