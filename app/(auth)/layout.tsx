import type { ReactNode } from "react";

/** Sign-in and recovery screens — intentionally outside the (dashboard) AppShell. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
