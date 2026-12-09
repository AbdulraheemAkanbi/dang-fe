import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { StampPanel } from "@/features/auth/components/auth-showcase";
import { ResetCodeForm } from "@/features/auth/components/verify-flows";

export const metadata: Metadata = { title: "Enter your code" };

export default function VerifyEmailPage() {
  return (
    <AuthShell showcase={<StampPanel headline="One more layer between you and DANG" />}>
      <ResetCodeForm />
    </AuthShell>
  );
}
