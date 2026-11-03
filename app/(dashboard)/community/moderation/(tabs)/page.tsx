import type { Metadata } from "next";
import { ReportsScreen } from "@/features/moderation/components/reports-screen";

export const metadata: Metadata = { title: "Moderation and safety" };

export default function ReportsPage() {
  return <ReportsScreen />;
}
