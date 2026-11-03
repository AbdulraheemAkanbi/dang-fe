import type { Metadata } from "next";
import { LogScreen } from "@/features/moderation/components/log-screen";

export const metadata: Metadata = { title: "Action log" };

export default function ActionLogPage() {
  return <LogScreen />;
}
