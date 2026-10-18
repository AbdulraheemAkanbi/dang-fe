import type { ReactNode } from "react";

/** Full-screen routes (live room) — intentionally outside the (dashboard) AppShell. */
export default function LiveLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
