"use client";

import { AccountTab, PaymentTab, SecurityTab } from "./member-account-tabs";
import { MemberRewardsTab } from "@/features/rewards/components/member-rewards";
import type { MemberDetail } from "../types";
import { ActivityTab, CommunityTab, MembershipTab, ProfileTab, WithMember } from "./member-profile-tabs";

const TABS = {
  profile: ProfileTab,
  membership: MembershipTab,
  activity: ActivityTab,
  community: CommunityTab,
  payment: PaymentTab,
  account: AccountTab,
  security: SecurityTab,
  rewards: ({ m }: { m: MemberDetail }) => <MemberRewardsTab memberId={m.id} />,
} as const;

export type MemberTabName = keyof typeof TABS;

/** Client entry for each member tab route (server pages can't pass render functions). */
export function MemberTab({ id, tab }: { id: string; tab: MemberTabName }) {
  const Tab = TABS[tab];
  return <WithMember id={id}>{(m) => <Tab m={m} />}</WithMember>;
}
