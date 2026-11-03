"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TabNav } from "@/components/ui/tab-nav";
import { InviteDialog } from "./admins-tab";

export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [inviting, setInviting] = useState(false);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[30px] font-medium">Settings</h1>
          <p className="mt-1 text-sm text-ink-muted">How the community is set up, who can get in here, and what leaves the building.</p>
        </div>
        {pathname.startsWith("/settings/admins") && (
          <Button variant="dark" size="lg" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => setInviting(true)}>
            Invite an admin
          </Button>
        )}
      </div>
      <TabNav
        ariaLabel="Settings sections"
        items={[
          { label: "General", href: "/settings", exact: true },
          { label: "Admin users", href: "/settings/admins" },
          { label: "Safety", href: "/settings/safety" },
          { label: "Data", href: "/settings/data" },
          { label: "Audit log", href: "/settings/audit" },
        ]}
      />
      {children}
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </div>
  );
}
