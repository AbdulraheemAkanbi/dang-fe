import type { Metadata } from "next";
import { DataTab } from "@/features/settings/components/data-tab";

export const metadata: Metadata = { title: "Data" };

export default function Page() {
  return <DataTab />;
}
