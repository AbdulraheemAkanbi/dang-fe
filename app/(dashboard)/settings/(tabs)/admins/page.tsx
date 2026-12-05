import type { Metadata } from "next";
import { AdminsTab } from "@/features/settings/components/admins-tab";

export const metadata: Metadata = { title: "Admin users" };

export default function Page() {
  return <AdminsTab />;
}
