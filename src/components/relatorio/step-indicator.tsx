import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface StepIndicatorProps {
  steps: string[];
  current: number;
  onSelect?: (index: number) => void;
  maxReached: number;
}

export function StepIndicator({ steps, current, onSelect, maxReached }: StepIndicatorProps) {
  const pct = ((current + 1) / steps.length) * 100;
  return (
    <div className="space-y-4">
      {/* Mobile: compact bar */}
      <div className="md:hidden">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-medium text-foreground">
            Etapa <span className="text-gradient font-semibold">{current + 1}</span>
            <span className="text-muted-foreground"> / {steps.length}</span>
          </span>
          <span className="text-muted-foreground truncate max-w-[60%] text-right">{steps[current]}</span>
        </div>
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full gradient-primary transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Desktop: connected pill stepper */}
      <div className="hidden md:block">
        <div className="relative">
          {/* connecting line */}
          <div className="absolute left-4 right-4 top-4 h-[2px] bg-border" aria-hidden />
          <div
            className="absolute left-4 top-4 h-[2px] gradient-primary transition-all duration-500 ease-out"
            style={{ width: `calc((100% - 2rem) * ${current / Math.max(1, steps.length - 1)})` }}
            aria-hidden
          />

          <ol className="relative flex items-start justify-between gap-1">
            {steps.map((label, i) => {
              const done = i < current;
              const active = i === current;
              const clickable = i <= maxReached;
              return (
                <li key={label} className="flex-1 min-w-0">
                  <button
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && onSelect?.(i)}
                    className={cn(
                      "group flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-1 text-[11px] transition-colors",
                      clickable ? "cursor-pointer hover:bg-accent/60" : "cursor-not-allowed opacity-55",
                    )}
                  >
                    <span
                      className={cn(
                        "relative grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold transition-all",
                        done && "gradient-primary border-transparent text-primary-foreground shadow-card",
                        active &&
                          "border-primary bg-background text-primary shadow-glow ring-4 ring-primary/15",
                        !done && !active && "border-border bg-background text-muted-foreground",
                      )}
                    >
                      {done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        "truncate w-full text-center leading-tight",
                        active
                          ? "text-foreground font-semibold"
                          : done
                            ? "text-foreground/80"
                            : "text-muted-foreground",
                      )}
                    >
                      {label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
