import { cva, type VariantProps } from "class-variance-authority";
import Link, { type LinkProps } from "next/link";
import {
  forwardRef,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-brand-500 text-white hover:bg-brand-700",
        dark: "bg-ink text-white hover:bg-ink/90",
        outline: "border border-line bg-white text-ink hover:bg-surface-page",
        danger: "bg-danger text-white hover:bg-danger/90",
        "outline-brand":
          "border border-brand-500 bg-white text-brand-500 hover:bg-brand-50",
        "outline-danger":
          "border border-danger bg-white text-danger hover:bg-danger-soft",
        ghost: "text-ink-muted hover:bg-black/5",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4 text-sm",
        lg: "h-11 px-5 text-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  }
);

interface SharedProps extends VariantProps<typeof buttonVariants> {
  leftIcon?: ReactNode;
}

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    SharedProps {
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant,
      size,
      leftIcon,
      loading = false,
      disabled,
      children,
      type = "button",
      ...rest
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...rest}
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          leftIcon
        )}
        {children}
      </button>
    );
  }
);

export interface LinkButtonProps
  extends Omit<
      AnchorHTMLAttributes<HTMLAnchorElement>,
      keyof LinkProps | "href"
    >,
    LinkProps,
    SharedProps {}

/** A Next.js <Link> that looks like a Button. */
export function LinkButton({
  className,
  variant,
  size,
  leftIcon,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size }), className)}
      {...rest}
    >
      {leftIcon}
      {children}
    </Link>
  );
}
