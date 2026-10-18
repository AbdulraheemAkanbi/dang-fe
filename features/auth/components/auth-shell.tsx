import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";

interface AuthShellProps {
  /** Left-hand marketing panel (hidden below `lg`). */
  showcase: ReactNode;
  children: ReactNode;
}

/** Split auth page: showcase panel on the left, centred form column on the right. */
export function AuthShell({ showcase, children }: AuthShellProps) {
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2">
      <aside aria-hidden className="sticky top-0 hidden h-dvh lg:block">
        {showcase}
      </aside>
      <div className="flex min-h-dvh flex-col px-4 py-8 sm:px-8">
        <main className="flex flex-1 flex-col items-center justify-center gap-8">
          <Logo size="lg" />
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
        <footer className="pt-8 text-center text-xs text-ink">
          Copyright @{new Date().getFullYear()} - DANG
        </footer>
      </div>
    </div>
  );
}

interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}

export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <section className="rounded-2xl border border-line bg-white px-6 py-8 shadow-[0_1px_3px_rgb(16_24_40/0.04)] sm:px-7">
      <header className="mb-6 text-center">
        <h1 className="text-lg font-semibold text-ink">{title}</h1>
        {description && <p className="mt-1.5 text-xs leading-5 text-ink-subtle">{description}</p>}
      </header>
      {children}
    </section>
  );
}

/** Inline error shown above the submit button for server-side failures. */
export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
      {message}
    </p>
  );
}
