import type { Metadata } from "next";
import { OverviewScreen } from "@/features/inner-circle/components/overview-screen";

export const metadata: Metadata = { title: "Inner Circle · Community" };

export default function Page() {
  return <OverviewScreen />;
}
