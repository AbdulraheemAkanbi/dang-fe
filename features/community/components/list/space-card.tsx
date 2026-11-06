import Image from "next/image";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";
import type { Space } from "../../type";
import { SpaceStatusBadge } from "./space-status-badge";

export function SpaceCard({ space }: { space: Space }) {
  return (
    <Card className="overflow-hidden">
      <div className="relative">
        <Image
          src={space.coverUrl} unoptimized={!space.coverUrl.startsWith("/")}
          alt=""
          width={510}
          height={125}
          className="h-28 w-full object-cover"
        />
        <SpaceStatusBadge
          isActive={space.isActive}
          className="absolute right-2 top-2 border border-success/20 bg-white"
        />
      </div>
      <div className="space-y-2 p-4">
        <h3 className="font-heading text-base font-medium">{space.name}</h3>
        <p className="line-clamp-2 min-h-10 text-[13px] leading-5 text-ink-muted">
          {space.description}
        </p>
        <div className="flex items-center justify-between pt-2">
          <span className="text-[13px] text-ink-muted">
            {formatCount(space.memberCount)} members
          </span>
          <LinkButton
            href={`/community/spaces/${space.id}`}
            variant="ghost"
            size="sm"
            className="bg-brand-50 text-brand-500 hover:bg-brand-100"
          >
            View All
          </LinkButton>
        </div>
      </div>
    </Card>
  );
}
