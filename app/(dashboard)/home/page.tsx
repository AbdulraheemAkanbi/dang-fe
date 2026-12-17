import type { Metadata } from "next";
import { FeedScreen } from "@/features/feed/components/feed-screen";

export const metadata: Metadata = { title: "Home" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return <FeedScreen key={tab} tab={tab === "following" ? "following" : "for_you"} />;
}
