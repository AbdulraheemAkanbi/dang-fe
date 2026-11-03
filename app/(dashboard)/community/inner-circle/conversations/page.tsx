import type { Metadata } from "next";
import { ConversationsScreen } from "@/features/inner-circle/components/conversations-screen";

export const metadata: Metadata = { title: "Conversations · Inner Circle" };

export default function Page() {
  return <ConversationsScreen />;
}
