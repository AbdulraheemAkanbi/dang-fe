import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { MosaicPanel, RESET_MOSAIC } from "@/features/auth/components/auth-showcase";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Reset Password" };

/** The emailed link lands here with `?token=`. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell showcase={<MosaicPanel headline="New password, same DANG glow." rows={RESET_MOSAIC} />}>
      <ResetPasswordForm token={typeof token === "string" ? token : undefined} />
    </AuthShell>
  );
}
