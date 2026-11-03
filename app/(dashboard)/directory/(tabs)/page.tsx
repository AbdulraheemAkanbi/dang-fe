import type { Metadata } from "next";
import { BusinessesScreen } from "@/features/directory/components/businesses-screen";

export const metadata: Metadata = { title: "Directory" };

export default function DirectoryPage() {
  return <BusinessesScreen />;
}
