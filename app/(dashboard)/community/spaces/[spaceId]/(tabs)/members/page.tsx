import { MembersTab } from "@/features/community/components/detail/members-tab";

export default async function Page({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <MembersTab spaceId={spaceId} />;
}
