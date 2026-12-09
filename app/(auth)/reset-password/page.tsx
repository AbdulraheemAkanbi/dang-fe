import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { MosaicPanel, RESET_MOSAIC } from "@/features/auth/components/auth-showcase";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Reset Password" };

/** Reached from the code screen (/verify-email) once the emailed code checks out. */
export default function ResetPasswordPage() {
  return (
    <AuthShell showcase={<MosaicPanel headline="New password, same DANG glow." rows={RESET_MOSAIC} />}>
      <ResetPasswordForm />
    </AuthShell>
  );
}
