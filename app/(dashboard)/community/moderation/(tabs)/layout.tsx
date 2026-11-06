import { connection } from "next/server";
import type { ReactNode } from "react";
import { ModerationShell } from "@/features/moderation/components/moderation-shell";

export default async function ModerationLayout({ children }: { children: ReactNode }) {
  // The action log reads ?entry= with useSearchParams; render per request so it needs no <Suspense>.
  await connection();
  return <ModerationShell>{children}</ModerationShell>;
}
