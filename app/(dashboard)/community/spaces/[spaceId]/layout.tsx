import type { ReactNode } from "react";
import { SpaceHeader } from "../../../../../features/community/components/detail/space-header";

export default async function SpaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = await params;
  return (
    <div className="space-y-6">
      <SpaceHeader spaceId={spaceId} />
      {children}
    </div>
  );
}
