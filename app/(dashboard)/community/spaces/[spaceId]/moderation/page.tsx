import type { Metadata } from "next";
import { ModerationQueueScreen } from "@/features/community/components/moderation/moderation-queue-screen";

export const metadata: Metadata = { title: "Moderation Queue · Community" };

export default async function Page({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <ModerationQueueScreen spaceId={spaceId} />;
}
