import { LiveSessionsPage } from "@/app/(dashboard)/community/live/components/live-sessions-page";

export default async function SpaceLiveSessionsPage({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <LiveSessionsPage spaceId={spaceId} />;
}
