import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { MosaicPanel, SIGN_IN_MOSAIC } from "@/features/auth/components/auth-showcase";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Sign In" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell showcase={<MosaicPanel headline="Sign in to keep DANG running smoothly." rows={SIGN_IN_MOSAIC} />}>
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </AuthShell>
  );
}
