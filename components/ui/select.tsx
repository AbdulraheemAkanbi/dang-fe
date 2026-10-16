import { ChevronDown } from 'lucide-react';
import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import type { SelectOption } from '@/types/common';
import { fieldBase, fieldBorder } from './input';

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  options: readonly SelectOption[];
  /** Renders a leading empty option with this label (also acts as the "no filter" state). */
  placeholder?: string;
  invalid?: boolean;
  /** `field` = form control, `filter` = compact toolbar pill. */
  variant?: 'field' | 'filter';
}

/**
 * Styled native <select>: fully accessible, keyboard-friendly and works with
 * React Hook Form's `register` via the forwarded ref.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, options, placeholder, invalid, variant = 'field', ...rest },
  ref,
) {
  return (
    <div className={cn('relative', variant === 'field' && 'w-full')}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          fieldBase,
          fieldBorder(invalid),
          'cursor-pointer appearance-none truncate pr-9',
          variant === 'field' ? 'h-11' : 'h-10 w-auto min-w-[112px] pl-4 text-ink-muted',
          className,
        )}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
      />
    </div>
  );
});
