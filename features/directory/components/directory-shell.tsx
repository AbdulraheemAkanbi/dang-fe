"use client";

import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TabNav } from "@/components/ui/tab-nav";
import { useDirectoryStats } from "../hooks/use-directory";
import { AddServiceDialog } from "./service-dialogs";

export function DirectoryShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data } = useDirectoryStats();
  const [adding, setAdding] = useState(false);
  const onServices = pathname.startsWith("/directory/services");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[30px] font-medium">Directory</h1>
          <p className="mt-1 text-sm text-ink-muted">Business profiles members build, and the services they can pick from.</p>
        </div>
        {onServices && (
          <Button variant="dark" size="lg" leftIcon={<Plus className="size-4" aria-hidden />} onClick={() => setAdding(true)}>
            Add a service
          </Button>
        )}
      </div>
      <TabNav
        ariaLabel="Directory sections"
        items={[
          { label: "Businesses", href: "/directory", exact: true, count: data?.businesses },
          { label: "Verification", href: "/directory/verification", count: data?.waiting },
          { label: "Services", href: "/directory/services", count: data?.servicesCount },
        ]}
      />
      {children}
      <AddServiceDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
