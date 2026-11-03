import type { Metadata } from "next";
import { CrisisCaseScreen } from "@/features/moderation/components/crisis-case";

export async function generateMetadata({ params }: { params: Promise<{ signalId: string }> }): Promise<Metadata> {
  const { signalId } = await params;
  return { title: `${signalId} · Crisis signal` };
}

export default async function CrisisCasePage({ params }: { params: Promise<{ signalId: string }> }) {
  const { signalId } = await params;
  return <CrisisCaseScreen id={signalId} />;
}
