import type { Metadata } from "next";
import { SafetyTab } from "@/features/settings/components/safety-tab";

export const metadata: Metadata = { title: "Safety settings" };

export default function Page() {
  return <SafetyTab />;
}
