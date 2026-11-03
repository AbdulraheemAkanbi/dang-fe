import type { Metadata } from "next";
import { ContentEditor } from "@/features/content/components/content-editor";

export const metadata: Metadata = { title: "New content" };

export default function Page() {
  return <ContentEditor />;
}
