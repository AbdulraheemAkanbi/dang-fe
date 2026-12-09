"use client";

import { Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { tokenStore } from "@/services";
import { useCurrentAdmin, useSession } from "../hooks/use-auth";

/**
 * Keeps the dashboard behind sign-in. No session (or one the API refuses and can't refresh)
 * sends the admin to /sign-in, then back to where they were.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const signedIn = useSession();
  // Loads the admin once per session; a 401 that can't be refreshed clears the session.
  const admin = useCurrentAdmin().data;
  // Signed in with a temporary password: the API refuses everything else (403
  // PASSWORD_CHANGE_REQUIRED) until a new one is chosen.
  const mustChange = admin?.mustChangePassword ?? false;

  useEffect(() => {
    // Read storage directly: the hook's first render is the server snapshot (signed out).
    if (!tokenStore.hasSession()) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    else if (mustChange) router.replace("/change-password");
  }, [signedIn, mustChange, pathname, router]);

  if (!signedIn || mustChange)
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-page" role="status" aria-label="Checking your session">
        <Loader2 className="size-6 animate-spin text-brand-500" aria-hidden />
      </div>
    );
  return <>{children}</>;
}
