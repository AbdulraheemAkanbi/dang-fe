import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { StampPanel } from "@/features/auth/components/auth-showcase";
import { ResetSuccessCard } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = { title: "Password Reset" };

export default function ResetSuccessPage() {
  return (
    <AuthShell showcase={<StampPanel headline="All Refreshed, DANG is ready when you are." />}>
      <ResetSuccessCard />
    </AuthShell>
  );
}
