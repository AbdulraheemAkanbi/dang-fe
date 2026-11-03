import type { Metadata } from "next";
import { VerificationScreen } from "@/features/directory/components/verification-screen";

export const metadata: Metadata = { title: "Verification · Directory" };

export default function VerificationPage() {
  return <VerificationScreen />;
}
