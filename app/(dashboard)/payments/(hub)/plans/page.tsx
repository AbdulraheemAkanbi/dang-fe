import type { Metadata } from "next";
import { PlansScreen } from "@/features/payments/components/plans-screen";

export const metadata: Metadata = { title: "Plans & Pricing · Payments" };

export default function Page() {
  return <PlansScreen />;
}
