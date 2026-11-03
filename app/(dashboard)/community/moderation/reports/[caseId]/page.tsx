import type { Metadata } from "next";
import { ReportCaseScreen } from "@/features/moderation/components/report-case";

export async function generateMetadata({ params }: { params: Promise<{ caseId: string }> }): Promise<Metadata> {
  const { caseId } = await params;
  return { title: `${caseId} · Moderation` };
}

export default async function ReportCasePage({ params }: { params: Promise<{ caseId: string }> }) {
  const { caseId } = await params;
  return <ReportCaseScreen id={caseId} />;
}
