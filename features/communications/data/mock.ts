import type { Channel, Tier } from "../types";

/** Labels only: Announcements, Support and the Help Centre are live (`services/`). */

export const TIER_LABEL: Record<Tier, string> = { baby: "Dang Baby", boss: "Dang Boss", leader: "Dang Leader", inner_circle: "Inner Circle" };
export const CHANNEL_LABEL: Record<Channel, string> = { push: "Push", in_app: "In-app" };
