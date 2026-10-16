import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export const fieldBase =
  'w-full rounded-lg border bg-white px-3 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-surface-page disabled:text-ink-subtle';

export function fieldBorder(invalid?: boolean): string {
  return invalid ? 'border-danger' : 'border-line';
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, fieldBorder(invalid), 'h-11', className)}
      {...rest}
    />
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, rows = 4, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(fieldBase, fieldBorder(invalid), 'resize-y py-3', className)}
      {...rest}
    />
  );
});
