import type { Metadata } from "next";
import { SubscriberDetailScreen } from "@/features/payments/components/subscriber-detail";

export const metadata: Metadata = { title: "Subscriber · Payments" };

export default async function Page({
  params,
}: {
  params: Promise<{ subscriptionId: string }>;
}) {
  const { subscriptionId } = await params;
  return <SubscriberDetailScreen subscriptionId={subscriptionId} />;
}
