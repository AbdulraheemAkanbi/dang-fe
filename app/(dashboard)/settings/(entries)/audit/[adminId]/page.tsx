import type { Metadata } from "next";
import { AdminAuditScreen } from "@/features/settings/components/admin-audit-screen";

export const metadata: Metadata = { title: "Admin audit log" };

export default async function AdminAuditPage({ params }: { params: Promise<{ adminId: string }> }) {
  const { adminId } = await params;
  return <AdminAuditScreen id={adminId} />;
}
