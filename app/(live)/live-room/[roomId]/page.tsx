import type { Metadata } from "next";
import { LiveRoomScreen } from "@/app/(dashboard)/community/live/room/live-room-screen";

export const metadata: Metadata = { title: "Live room · DANG Admin" };

export default async function LiveRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  return <LiveRoomScreen roomId={roomId} />;
}
