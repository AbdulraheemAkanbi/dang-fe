import type { Metadata } from "next";
import { AnnouncementsScreen } from "@/features/communications/components/announcements-screen";

export const metadata: Metadata = { title: "Communications" };

export default function Page() {
  return <AnnouncementsScreen />;
}
