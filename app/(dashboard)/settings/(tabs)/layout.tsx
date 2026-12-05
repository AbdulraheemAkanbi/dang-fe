import { connection } from "next/server";
import type { ReactNode } from "react";
import { SettingsShell } from "@/features/settings/components/settings-shell";

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  // The audit log reads ?who= with useSearchParams; render per request so it needs no <Suspense>.
  await connection();
  return <SettingsShell>{children}</SettingsShell>;
}
