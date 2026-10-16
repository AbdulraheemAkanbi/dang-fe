import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface StepperStep {
  id: string;
  label: string;
}

interface StepperProps {
  steps: readonly StepperStep[];
  /** Zero-based index of the active step. */
  currentIndex: number;
  className?: string;
}

export function Stepper({ steps, currentIndex, className }: StepperProps) {
  return (
    <ol className={cn('flex items-start', className)} aria-label="Progress">
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li
            key={step.id}
            aria-current={active ? 'step' : undefined}
            className={cn('flex flex-col items-center gap-2', index > 0 && 'flex-1')}
          >
            <div className="flex w-full items-center">
              {index > 0 && <span aria-hidden className={cn('h-px flex-1', done || active ? 'bg-brand-500' : 'bg-line')} />}
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium',
                  active || done ? 'bg-brand-500 text-white' : 'bg-gray-200 text-ink-muted',
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : index + 1}
              </span>
            </div>
            <span className={cn('text-xs', active ? 'text-ink' : 'text-ink-muted')}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
