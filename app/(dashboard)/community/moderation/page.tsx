import { PageHeader } from "@/components/layout/page-header";
import { ComingSoon } from "@/components/ui/coming-soon";

export default function ModerationPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Moderation" description="Review reported content." />
      <ComingSoon
        title="Moderation queue"
        description="This screen hasn’t been designed yet."
      />
    </div>
  );
}
