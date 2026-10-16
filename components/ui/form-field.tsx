import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  invalid: boolean;
}

interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string | undefined;
  hint?: string;
  optional?: boolean;
  className?: string;
  /** Render-prop so the control receives the correct id / aria wiring. */
  children: (control: FieldControlProps) => ReactNode;
}

export function FormField({
  label,
  required,
  optional,
  error,
  hint,
  className,
  children,
}: FormFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const hasMessage = Boolean(error ?? hint);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
        {optional && (
          <span className="ml-1 font-normal text-ink-subtle">(optional)</span>
        )}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        )}
      </label>
      {children({
        id,
        invalid: Boolean(error),
        ...(hasMessage ? { "aria-describedby": messageId } : {}),
      })}
      {hasMessage && (
        <p
          id={messageId}
          className={cn("text-xs", error ? "text-danger" : "text-ink-subtle")}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
