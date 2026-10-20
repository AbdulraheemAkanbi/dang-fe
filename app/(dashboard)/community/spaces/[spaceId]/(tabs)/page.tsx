import { FeedTab } from "@/features/community/components/detail/feed-tab";

export default async function Page({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <FeedTab spaceId={spaceId} />;
}
