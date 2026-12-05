import { redirect } from "next/navigation";

/** The Feed tab was folded into each piece's page; old links land on the library. */
export default function Page() {
  redirect("/content");
}
