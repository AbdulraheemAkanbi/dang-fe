import { redirect } from "next/navigation";

/**
 * Older invite emails linked here. Invites are now accepted by signing in with the temporary
 * password from the email (finishing sign-in accepts it), so this only forwards to sign-in.
 */
export default function AcceptInvitePage() {
  redirect("/sign-in");
}
