import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'>;

/** Accessible toggle built on a native checkbox so it works with `register`. */
export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { className, ...rest },
  ref,
) {
  return (
    <span className={cn('relative inline-flex h-5 w-9 shrink-0', className)}>
      <input ref={ref} type="checkbox" role="switch" className="peer sr-only" {...rest} />
      <span
        aria-hidden
        className="absolute inset-0 rounded-full bg-gray-300 transition-colors peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500/40 peer-disabled:opacity-50"
      />
      <span
        aria-hidden
        className="absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4"
      />
    </span>
  );
});
