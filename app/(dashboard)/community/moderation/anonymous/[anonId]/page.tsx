import type { Metadata } from "next";
import { AnonReviewScreen } from "@/features/moderation/components/anon-review";

export async function generateMetadata({ params }: { params: Promise<{ anonId: string }> }): Promise<Metadata> {
  const { anonId } = await params;
  return { title: `${anonId} · Anonymous` };
}

export default async function AnonReviewPage({ params }: { params: Promise<{ anonId: string }> }) {
  const { anonId } = await params;
  return <AnonReviewScreen id={anonId} />;
}
