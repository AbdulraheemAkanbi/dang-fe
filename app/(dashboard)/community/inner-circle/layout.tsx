import type { ReactNode } from "react";
import { InnerCircleShell } from "@/features/inner-circle/components/inner-circle-shell";

export default function InnerCircleLayout({ children }: { children: ReactNode }) {
  return <InnerCircleShell>{children}</InnerCircleShell>;
}
