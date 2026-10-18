import { PageHeader } from "@/components/layout/page-header";
import { ComingSoon } from "@/components/ui/coming-soon";

export default function PostsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Posts"
        description="Browse and manage posts across all spaces."
      />
      <ComingSoon
        title="Posts"
        description="This screen hasn’t been designed yet."
      />
    </div>
  );
}
