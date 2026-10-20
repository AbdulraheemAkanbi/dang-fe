import React from "react";
import { LiveSessionsPage } from "../../../live/components/live-sessions-page";

export default async function SpaceLiveSessionsPage({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <LiveSessionsPage spaceId={spaceId} />;
}
