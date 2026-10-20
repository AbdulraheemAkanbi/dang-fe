import { SettingsTab } from "../../../../../../features/community/components/detail/settings-tab";
import React from "react";

export default async function Page({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return <SettingsTab spaceId={spaceId} />;
}
