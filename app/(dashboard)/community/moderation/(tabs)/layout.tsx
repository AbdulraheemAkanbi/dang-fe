import type { ReactNode } from "react";
import { ModerationShell } from "@/features/moderation/components/moderation-shell";

export default function ModerationLayout({ children }: { children: ReactNode }) {
  return <ModerationShell>{children}</ModerationShell>;
}
