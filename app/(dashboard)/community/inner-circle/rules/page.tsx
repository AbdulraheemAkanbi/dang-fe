import type { Metadata } from "next";
import { RulesScreen } from "@/features/inner-circle/components/rules-screen";

export const metadata: Metadata = { title: "Rules · Inner Circle" };

export default function Page() {
  return <RulesScreen />;
}
