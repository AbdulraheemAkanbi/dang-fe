import type { Metadata } from "next";
import { PlanForm } from "@/features/payments/components/plan-form";

export const metadata: Metadata = { title: "Create plan · Payments" };

export default function Page() {
  return <PlanForm />;
}
