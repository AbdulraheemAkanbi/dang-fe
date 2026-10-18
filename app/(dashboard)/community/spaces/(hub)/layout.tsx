import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav, type TabNavItem } from "@/components/ui/tab-nav";
import { CreateSpaceButton } from "@/features/community/components/list/create-space-button";

const TABS: readonly TabNavItem[] = [
  { label: "Overview", href: "/community/spaces", exact: true },
  { label: "Spaces List", href: "/community/spaces/list" },
];

export default function SpacesHubLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Spaces"
        description="Create and manage community spaces."
        actions={<CreateSpaceButton />}
      />
      <TabNav items={TABS} ariaLabel="Spaces sections" />
      {children}
    </div>
  );
}
