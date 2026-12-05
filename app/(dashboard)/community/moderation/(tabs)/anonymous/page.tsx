import type { Metadata } from "next";
import { AnonScreen } from "@/features/moderation/components/anon-screen";

export const metadata: Metadata = { title: "Anonymous posts" };

export default function AnonymousPage() {
  return <AnonScreen />;
}
