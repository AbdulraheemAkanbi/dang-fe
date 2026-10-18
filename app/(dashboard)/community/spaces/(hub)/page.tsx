import type { Metadata } from "next";
import { CommunityOverviewScreen } from "@/features/community/components/overview/overview-screen";

export const metadata: Metadata = { title: "Community" };

export default function CommunityOverviewPage() {
  return <CommunityOverviewScreen />;
}
