import type { Metadata } from "next";
import { OverviewScreen } from "@/features/payments/components/overview-screen";

export const metadata: Metadata = { title: "Payments & Revenue" };

export default function Page() {
  return <OverviewScreen />;
}
