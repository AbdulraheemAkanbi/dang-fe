import { redirect } from "next/navigation";

/** Sign-in moved to /sign-in (the path the backend's emails use). Keeps old links and bookmarks working. */
export default async function LoginRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const v of Array.isArray(value) ? value : value === undefined ? [] : [value]) params.append(key, v);
  }
  const query = params.toString();
  redirect(query ? `/sign-in?${query}` : "/sign-in");
}
