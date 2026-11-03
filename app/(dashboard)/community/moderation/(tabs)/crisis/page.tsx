import type { Metadata } from "next";
import { CrisisScreen } from "@/features/moderation/components/crisis-screen";

export const metadata: Metadata = { title: "Crisis signals" };

export default function CrisisPage() {
  return <CrisisScreen />;
}
