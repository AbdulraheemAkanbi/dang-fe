import type { Metadata } from "next";
import { ThreadScreen } from "@/features/feed/components/thread-screen";

export const metadata: Metadata = { title: "Post" };

export default async function Page({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  return <ThreadScreen id={postId} />;
}
