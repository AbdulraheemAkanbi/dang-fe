import type { Metadata } from "next";
import { ServicesScreen } from "@/features/directory/components/services-screen";

export const metadata: Metadata = { title: "Services · Directory" };

export default function ServicesPage() {
  return <ServicesScreen />;
}
