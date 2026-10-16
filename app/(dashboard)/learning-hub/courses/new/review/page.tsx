import type { Metadata } from "next";
import { ReviewScreen } from "@/features/learning-hub/components/create/review-screen";

export const metadata: Metadata = { title: "Review & Publish" };

export default function CourseReviewPage() {
  return <ReviewScreen />;
}
