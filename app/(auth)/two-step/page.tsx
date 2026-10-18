import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { MosaicPanel, RESET_MOSAIC } from "@/features/auth/components/auth-showcase";
import { TwoStepForm } from "@/features/auth/components/verify-flows";

export const metadata: Metadata = { title: "2 Step Verification" };

export default function TwoStepPage() {
  return (
    <AuthShell showcase={<MosaicPanel headline="Double the layers, double the DANG protection" rows={RESET_MOSAIC} />}>
      <TwoStepForm />
    </AuthShell>
  );
}
