import type { Metadata } from "next";
import { ContentDetailScreen } from "@/features/content/components/content-detail";

export const metadata: Metadata = { title: "Content" };

export default async function Page({ params }: { params: Promise<{ contentId: string }> }) {
  const { contentId } = await params;
  return <ContentDetailScreen id={contentId} />;
}
