import { useState } from "react";
import { HelpCircle, ArrowLeft, ArrowRight, Lightbulb, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { TUTORIAL_STEPS } from "./mock-screens";

export function TutorialButton() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  const total = TUTORIAL_STEPS.length;
  const current = TUTORIAL_STEPS[step];

  function reset() {
    setStep(0);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        className="group relative inline-flex items-center gap-2 rounded-full border border-primary/20 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-4 py-2 text-sm font-medium text-primary shadow-sm transition-all hover:shadow-md hover:border-primary/40 hover:from-primary/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span className="relative grid h-5 w-5 place-items-center rounded-full bg-primary/15">
          <HelpCircle className="h-3.5 w-3.5" />
          <span className="absolute inset-0 rounded-full bg-primary/30 opacity-0 blur-md transition-opacity group-hover:opacity-100" />
        </span>
        Tutorial guiado
        <Sparkles className="h-3.5 w-3.5 opacity-60" />
      </button>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) reset();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-w-3xl w-[100vw] sm:w-[95vw] h-[100dvh] sm:h-auto sm:max-h-[92vh] p-0 gap-0 sm:rounded-2xl overflow-hidden border-border/60 shadow-2xl flex flex-col"
        >
          <VisuallyHidden>
            <DialogTitle>Tutorial — {current.title}</DialogTitle>
          </VisuallyHidden>

          {/* Header com gradiente */}
          <div className="relative shrink-0 overflow-hidden border-b bg-gradient-to-br from-primary/10 via-background to-background px-4 sm:px-6 py-4">
            <div className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  Tutorial guiado
                </div>
                <h2 className="mt-1 truncate text-base sm:text-lg font-semibold">
                  {current.title}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Passo {step + 1} de {total}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="shrink-0 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Barra de progresso */}
            <div className="relative mt-3 h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60 transition-all duration-500 ease-out"
                style={{ width: `${((step + 1) / total) * 100}%` }}
              />
            </div>
          </div>

          {/* Corpo */}
          <div className="flex-1 overflow-y-auto bg-gradient-to-b from-muted/20 to-transparent">
            <div key={step} className="animate-in fade-in-50 slide-in-from-right-2 duration-300 p-4 sm:p-6 space-y-5">
              <div className="rounded-xl bg-background/60 p-3 sm:p-4 ring-1 ring-border/50 shadow-sm">
                {current.screen}
              </div>

              <div className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-background to-background p-4 sm:p-5">
                <div className="pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-amber-500/10 blur-2xl" />
                <div className="relative">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      <Lightbulb className="h-3.5 w-3.5" />
                    </span>
                    Como preencher
                  </div>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {current.tips.map((tip, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                        <span className="leading-relaxed">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Progress dots */}
              <div className="flex justify-center gap-1.5 pt-1">
                {TUTORIAL_STEPS.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setStep(i)}
                    aria-label={`Ir para passo ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === step
                        ? "w-8 bg-primary shadow-sm shadow-primary/40"
                        : i < step
                          ? "w-1.5 bg-primary/40 hover:bg-primary/60"
                          : "w-1.5 bg-muted-foreground/25 hover:bg-muted-foreground/50"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t bg-background/95 backdrop-blur px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="gap-1"
            >
              <ArrowLeft className="h-4 w-4" /> Anterior
            </Button>

            <span className="hidden sm:block text-xs text-muted-foreground tabular-nums">
              {step + 1} / {total}
            </span>

            {step === total - 1 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setOpen(false)}
                className="gap-1.5 bg-gradient-to-r from-primary to-primary/80 shadow-md hover:shadow-lg"
              >
                <Sparkles className="h-4 w-4" /> Concluir
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setStep((s) => Math.min(total - 1, s + 1))}
                className="gap-1 bg-gradient-to-r from-primary to-primary/80 shadow-md hover:shadow-lg"
              >
                Próximo <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
