import type { ReactNode } from 'react';

interface StepNavigationProps {
  steps: { label: string; icon: ReactNode }[];
  step: number;
  canReachStep: (step: number) => boolean;
  onSelect: (step: number) => void;
}

export function StepNavigation({ steps, step, canReachStep, onSelect }: StepNavigationProps) {
  const width = 100 / steps.length;
  return (
    <div className="flex bg-muted/50 p-1.5 rounded-full border border-border/50 backdrop-blur-sm relative overflow-hidden">
      <div
        className="absolute top-1.5 bottom-1.5 rounded-full bg-background shadow-sm border border-border/50 transition-all duration-500 ease-out"
        style={{ width: `calc(${width}% - 6px)`, left: `calc(${(step - 1) * width}% + 3px)` }}
      />
      {steps.map(({ label, icon }, index) => {
        const number = index + 1;
        const active = step === number;
        return (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-current={active ? 'step' : undefined}
            disabled={!canReachStep(number)}
            onClick={() => onSelect(number)}
            className={`relative flex-1 py-3 text-sm font-medium rounded-full transition-colors flex items-center justify-center gap-2 disabled:opacity-50 ${active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {icon}
            <span className="hidden sm:inline">{number}. {label}</span>
          </button>
        );
      })}
    </div>
  );
}
