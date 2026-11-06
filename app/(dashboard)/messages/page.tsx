import type { Metadata } from "next";
import { connection } from "next/server";
import { MessagesScreen } from "@/features/messages/components/messages-screen";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  // The open conversation lives in ?c= (read with useSearchParams); render per request so it needs no <Suspense>.
  await connection();
  return <MessagesScreen />;
}
