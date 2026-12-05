import type { ReactNode } from "react";
import { ContentShell } from "@/features/content/components/content-shell";

export default function ContentLayout({ children }: { children: ReactNode }) {
  return <ContentShell>{children}</ContentShell>;
}
