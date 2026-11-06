import type { Metadata } from "next";
import { HelpCentreScreen } from "@/features/communications/components/help-centre-screen";

export const metadata: Metadata = { title: "Help Centre" };

export default function Page() {
  return <HelpCentreScreen />;
}
