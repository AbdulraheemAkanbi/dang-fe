import type { Metadata } from "next";
import { BusinessDetailScreen } from "@/features/directory/components/business-detail";

export const metadata: Metadata = { title: "Business · Directory" };

export default async function BusinessPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ businessId }, { from }] = await Promise.all([params, searchParams]);
  return <BusinessDetailScreen id={businessId} from={from === "verification" ? "verification" : "businesses"} />;
}
