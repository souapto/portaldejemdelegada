import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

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
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">
          Etapa {current + 1} de {steps.length}
        </span>
        <span className="text-muted-foreground">{steps[current]}</span>
      </div>
      <Progress value={pct} className="h-2" />
      <div className="hidden md:flex items-center justify-between gap-1">
        {steps.map((label, i) => {
          const done = i < current;
          const active = i === current;
          const clickable = i <= maxReached;
          return (
            <button
              type="button"
              key={label}
              disabled={!clickable}
              onClick={() => clickable && onSelect?.(i)}
              className={cn(
                "flex flex-col items-center gap-1 flex-1 min-w-0 rounded-md p-1 text-[10px]",
                clickable && "hover:bg-accent cursor-pointer",
                !clickable && "cursor-not-allowed opacity-60",
              )}
            >
              <div
                className={cn(
                  "h-7 w-7 rounded-full grid place-items-center text-xs font-semibold border",
                  done && "bg-primary text-primary-foreground border-primary",
                  active && "bg-primary/10 text-primary border-primary",
                  !done && !active && "bg-background text-muted-foreground border-border",
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </div>
              <span
                className={cn(
                  "truncate w-full text-center",
                  active ? "text-foreground font-medium" : "text-muted-foreground",
                )}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
