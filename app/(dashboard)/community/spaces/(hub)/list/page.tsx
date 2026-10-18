import type { Metadata } from "next";
import { Suspense } from "react";
import { SpacesScreen } from "@/features/community/components/list/spaces-screen";

export const metadata: Metadata = { title: "Spaces · Community" };

export default function SpacesPage() {
  // useSearchParams (filters live in the URL) requires a Suspense boundary.
  return (
    <Suspense>
      <SpacesScreen />
    </Suspense>
  );
}
