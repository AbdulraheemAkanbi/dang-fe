import type { Metadata } from "next";
import { SubscribersScreen } from "@/features/payments/components/subscribers-screen";

export const metadata: Metadata = { title: "Subscribers & Billing · Payments" };

export default function Page() {
  return <SubscribersScreen />;
}
