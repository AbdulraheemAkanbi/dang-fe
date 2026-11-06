import type { Metadata } from "next";
import { SupportScreen } from "@/features/communications/components/support-screen";

export const metadata: Metadata = { title: "Support" };

export default function Page() {
  return <SupportScreen />;
}
