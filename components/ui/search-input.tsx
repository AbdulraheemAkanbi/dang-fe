import { Search } from 'lucide-react';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { fieldBase, fieldBorder } from './input';

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Slot on the right, e.g. a keyboard-shortcut hint. */
  trailing?: ReactNode;
  wrapperClassName?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { className, wrapperClassName, trailing, ...rest },
  ref,
) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
      />
      <input
        ref={ref}
        type="search"
        className={cn(fieldBase, fieldBorder(), 'h-10 pl-10', trailing ? 'pr-20' : undefined, className)}
        {...rest}
      />
      {trailing && <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div>}
    </div>
  );
});
