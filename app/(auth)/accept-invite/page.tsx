import type { Metadata } from "next";
import { AcceptInviteForm } from "@/features/auth/components/accept-invite-form";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { MosaicPanel, SIGN_IN_MOSAIC } from "@/features/auth/components/auth-showcase";

export const metadata: Metadata = { title: "Accept Invite" };

/** The admin invite email links here with `?token=` (valid 7 days; a resend replaces it). */
export default async function AcceptInvitePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell showcase={<MosaicPanel headline="Welcome to the team behind DANG." rows={SIGN_IN_MOSAIC} />}>
      <AcceptInviteForm token={typeof token === "string" ? token : undefined} />
    </AuthShell>
  );
}
