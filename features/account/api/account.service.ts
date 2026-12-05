import { ApiError, apiRequest, isMockMode } from "@/lib/api-client";
import { accountStore, inboxStore, urgentStore } from "../data/mock";
import type { Account, AccountPatch, AccountSummary, Inbox, InboxFilter, UrgentItem } from "../types";

const delay = (ms = 250): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const inFilter = (kind: string, f: InboxFilter) => f === "all" || kind === f;

export const accountService = {
  async get(): Promise<Account> {
    if (!isMockMode) return apiRequest<Account>("/me");
    await delay(150);
    return { ...structuredClone(accountStore), now: Date.now() };
  },

  async update(patch: AccountPatch): Promise<Account> {
    if (!isMockMode) return apiRequest<Account>("/me", { method: "PATCH", body: patch });
    await delay();
    if (patch.name !== undefined) {
      if (patch.name.trim().length < 2) throw new ApiError(422, "Add your full name.");
      accountStore.name = patch.name.trim();
    }
    if (patch.email !== undefined) {
      if (!/^\S+@\S+\.\S+$/.test(patch.email.trim())) throw new ApiError(422, "That email doesn’t look right.");
      accountStore.email = patch.email.trim();
    }
    if (patch.timezone) accountStore.timezone = patch.timezone;
    return { ...structuredClone(accountStore), now: Date.now() };
  },

  async changePassword(current: string, next: string): Promise<void> {
    if (!isMockMode) return apiRequest("/me/password", { method: "POST", body: { current, next } });
    await delay(400);
    if (!current) throw new ApiError(422, "Enter your current password.");
    if (next.length < 8) throw new ApiError(422, "Use at least 8 characters.");
    accountStore.passwordChangedAt = new Date().toISOString();
  },

  /** Signs out every device except this one. */
  async signOutOthers(): Promise<number> {
    if (!isMockMode) return apiRequest<number>("/me/sessions/others", { method: "DELETE" });
    await delay(400);
    const n = accountStore.devices.filter((d) => !d.current).length;
    accountStore.devices = accountStore.devices.filter((d) => d.current);
    return n;
  },

  async summary(): Promise<AccountSummary> {
    if (!isMockMode) return apiRequest<AccountSummary>("/me/summary");
    await delay(120);
    return { unread: inboxStore.filter((i) => !i.read).length, urgent: urgentStore.length };
  },

  async inbox(filter: InboxFilter): Promise<Inbox> {
    if (!isMockMode) return apiRequest<Inbox>("/me/inbox", { query: { filter } });
    await delay();
    // Chip counts are unread, so "All" matches the Inbox badge.
    const unread = inboxStore.filter((i) => !i.read);
    const counts = { all: unread.length } as Inbox["counts"];
    for (const f of ["mention", "assigned", "reply"] as const) counts[f] = unread.filter((i) => i.kind === f).length;
    return {
      items: inboxStore.filter((i) => inFilter(i.kind, filter)).sort((a, b) => b.at.localeCompare(a.at)),
      counts,
      unread: inboxStore.filter((i) => !i.read).length,
      now: Date.now(),
    };
  },

  async markRead(ids: string[] | "all"): Promise<void> {
    if (!isMockMode) return apiRequest("/me/inbox/read", { method: "POST", body: { ids } });
    await delay(150);
    for (const i of inboxStore) if (ids === "all" || ids.includes(i.id)) i.read = true;
  },

  async urgent(): Promise<UrgentItem[]> {
    if (!isMockMode) return apiRequest<UrgentItem[]>("/me/urgent");
    await delay();
    return [...urgentStore];
  },
};
