import type { Metadata } from "next";
import { EditPlanScreen } from "@/features/payments/components/plan-form";

export const metadata: Metadata = { title: "Edit plan · Payments" };

export default async function Page({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  return <EditPlanScreen planId={planId} />;
}
