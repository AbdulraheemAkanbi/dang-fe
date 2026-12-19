import type { Metadata } from "next";
import { LiveRoomScreen } from "@/app/(dashboard)/community/live/room/live-room-screen";

export const metadata: Metadata = { title: "Live room · DANG Admin" };

export default async function LiveRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ space?: string }>;
}) {
  const { roomId } = await params;
  const { space } = await searchParams;
  return <LiveRoomScreen roomId={roomId} spaceId={space} />;
}
