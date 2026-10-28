import type { Metadata } from "next";
import { TransactionsScreen } from "@/features/payments/components/transactions-screen";

export const metadata: Metadata = { title: "Transactions · Payments" };

export default function Page() {
  return <TransactionsScreen />;
}
