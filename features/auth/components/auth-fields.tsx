"use client";

import { Eye, EyeOff, Lock, Mail, type LucideIcon } from "lucide-react";
import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/cn";

interface IconInputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon: LucideIcon;
  invalid?: boolean;
  trailing?: ReactNode;
}

/** Soft-filled input with a leading icon, as used across the auth screens. */
export const IconInput = forwardRef<HTMLInputElement, IconInputProps>(function IconInput(
  { icon: Icon, invalid, trailing, className, ...rest },
  ref
) {
  return (
    <div className="relative">
      <Icon
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
      />
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          "h-11 w-full rounded-lg border bg-surface-page pl-9 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand-500 focus:bg-white",
          invalid ? "border-danger" : "border-line",
          trailing ? "pr-10" : "pr-3",
          className
        )}
        {...rest}
      />
      {trailing && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</div>}
    </div>
  );
});

export const EmailInput = forwardRef<HTMLInputElement, Omit<IconInputProps, "icon">>(
  function EmailInput(props, ref) {
    return (
      <IconInput
        ref={ref}
        icon={Mail}
        type="email"
        autoComplete="email"
        placeholder="Enter Email Address"
        {...props}
      />
    );
  }
);

export const PasswordInput = forwardRef<HTMLInputElement, Omit<IconInputProps, "icon" | "trailing">>(
  function PasswordInput(props, ref) {
    const [visible, setVisible] = useState(false);
    const Toggle = visible ? Eye : EyeOff;
    return (
      <IconInput
        ref={ref}
        icon={Lock}
        type={visible ? "text" : "password"}
        placeholder="••••••••••••"
        trailing={
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible((v) => !v)}
            className="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-black/5"
          >
            <Toggle className="size-4" aria-hidden />
          </button>
        }
        {...props}
      />
    );
  }
);

export const authButton = cva(
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand-700 text-sm font-medium text-white transition-colors hover:bg-brand-800 disabled:pointer-events-none disabled:opacity-60"
);
