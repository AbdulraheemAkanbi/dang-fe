import type { AccessRuleId, PlanTier, Provider, RevenueSource } from "./types";

export const ACCESS_RULES: ReadonlyArray<{ id: AccessRuleId; label: string; detail: string }> = [
  { id: "community", label: "Community feed & spaces", detail: "General, Finance, Career and Lifestyle spaces" },
  { id: "live", label: "Live sessions & hangouts", detail: "Priority RSVP to member events (ticket prices still apply)" },
  { id: "leaderboard", label: "Leaderboard & streaks", detail: "Appear on the community leaderboard" },
  { id: "inner_circle", label: "Inner Circle", detail: "Members on this plan can join the Inner Circle" },
];

export const TIER_LABEL: Record<PlanTier, string> = { baby: "DANG Baby", boss: "DANG Boss", leader: "DANG Leader" };

export const PROVIDER_LABEL: Record<Provider, string> = {
  paystack: "Paystack",
  flutterwave: "Flutterwave",
  stripe: "Stripe",
};

export const SOURCE_LABEL: Record<RevenueSource, string> = {
  membership: "Membership",
  course: "Course",
  event: "Event ticket",
  other: "Other",
};
