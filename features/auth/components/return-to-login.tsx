import Link from "next/link";

export function ReturnToLogin() {
  return (
    <p className="text-center text-xs text-ink-muted">
      Return to{" "}
      <Link href="/sign-in" className="font-medium text-brand-700 hover:underline">
        Login
      </Link>
    </p>
  );
}
