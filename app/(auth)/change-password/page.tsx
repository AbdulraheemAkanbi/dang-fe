import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { MosaicPanel, RESET_MOSAIC } from "@/features/auth/components/auth-showcase";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

/** First stop after signing in with an invite's temporary password (`mustChangePassword`). */
export default function ChangePasswordPage() {
  return (
    <AuthShell showcase={<MosaicPanel headline="Welcome to the team behind DANG." rows={RESET_MOSAIC} />}>
      <ChangePasswordForm />
    </AuthShell>
  );
}
