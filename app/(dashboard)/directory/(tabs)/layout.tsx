import type { ReactNode } from "react";
import { DirectoryShell } from "@/features/directory/components/directory-shell";

export default function DirectoryLayout({ children }: { children: ReactNode }) {
  return <DirectoryShell>{children}</DirectoryShell>;
}
