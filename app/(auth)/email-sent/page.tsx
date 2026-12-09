import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { StampPanel } from "@/features/auth/components/auth-showcase";
import { EmailSentCard } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Email Sent" };

/** Forgot password → here → "Reset Password" → the 6-digit code (/verify-email). */
export default function EmailSentPage() {
  return (
    <AuthShell showcase={<StampPanel headline="One more layer between you and DANG" />}>
      <EmailSentCard />
    </AuthShell>
  );
}
