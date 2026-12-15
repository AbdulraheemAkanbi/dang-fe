import { ApiError, apiRequest, isMockMode } from "@/lib/api-client";
import { accountStore } from "../data/mock";
import type { Account, AccountPatch } from "../types";

const delay = (ms = 250): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Devices and the time zone fallback are still mock; Inbox and Urgent moved to `inboxService`. */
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

};
