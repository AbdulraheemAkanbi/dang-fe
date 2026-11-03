import type { Metadata } from "next";
import { EditContentScreen } from "@/features/content/components/content-editor";

export const metadata: Metadata = { title: "Edit content" };

export default async function Page({
  params,
}: {
  params: Promise<{ contentId: string }>;
}) {
  const { contentId } = await params;
  return <EditContentScreen contentId={contentId} />;
}
