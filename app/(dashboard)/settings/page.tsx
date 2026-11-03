import type { Metadata } from "next";
import { GeneralTab } from "@/features/settings/components/general-tab";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <GeneralTab />;
}
