import type { Metadata } from "next";
import { PlanDetailScreen } from "@/features/payments/components/plan-detail";

export const metadata: Metadata = { title: "Plan · Payments" };

export default async function Page({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  return <PlanDetailScreen planId={planId} />;
}
