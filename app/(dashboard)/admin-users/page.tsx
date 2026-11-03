import { redirect } from "next/navigation";

/** Admin users live under Settings; the sidebar link lands there. */
export default function AdminUsersPage() {
  redirect("/settings/admins");
}
