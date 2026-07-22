import { useState } from "react";
import { HelpCircle, ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        className="gap-2"
      >
        <HelpCircle className="h-4 w-4" />
        Tutorial
      </Button>

      <Dialog
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) reset();
        }}
      >
        <DialogContent className="max-w-3xl w-[100vw] sm:w-[95vw] h-[100dvh] sm:h-auto sm:max-h-[92vh] p-0 flex flex-col gap-0 sm:rounded-lg">
          <DialogHeader className="px-4 sm:px-6 py-3 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <HelpCircle className="h-5 w-5 text-primary" />
              Tutorial — {current.title}
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Passo {step + 1} de {total}
            </p>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div>{current.screen}</div>

            <div className="rounded-lg border bg-muted/30 p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-2 text-sm font-semibold">
                <Lightbulb className="h-4 w-4 text-amber-500" />
                Como preencher
              </div>
              <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
                {current.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            {/* Progress dots */}
            <div className="flex justify-center gap-1.5 pt-1">
              {TUTORIAL_STEPS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setStep(i)}
                  aria-label={`Ir para passo ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                  }`}
                />
              ))}
            </div>
          </div>

          <DialogFooter className="px-4 sm:px-6 py-3 border-t shrink-0 flex-row justify-between sm:justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="h-4 w-4 mr-1" /> Anterior
            </Button>
            {step === total - 1 ? (
              <Button type="button" size="sm" onClick={() => setOpen(false)}>
                Concluir tutorial
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setStep((s) => Math.min(total - 1, s + 1))}
              >
                Próximo <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
