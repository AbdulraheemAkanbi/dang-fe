import type { Metadata } from "next";
import { MeetingsScreen } from "@/features/inner-circle/components/meetings-screen";

export const metadata: Metadata = { title: "Meetings & Sessions · Inner Circle" };

export default function Page() {
  return <MeetingsScreen />;
}
