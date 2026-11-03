import type { Metadata } from "next";
import { MembersPanel } from "@/features/inner-circle/components/members-panel";

export const metadata: Metadata = { title: "Members · Inner Circle" };

export default function Page() {
  return <MembersPanel />;
}
