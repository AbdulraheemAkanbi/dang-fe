import { CURRENT_ADMIN } from "@/config/current-admin";
import { memberStore, PLANS } from "@/features/members/data/mock";
import { adminStore, ROLE_LABEL } from "@/features/settings/data/mock";
import type { ChatMessage, Conversation, Participant } from "../types";

const MIN = 60_000;
const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * MIN).toISOString();

export const ME = { id: "me", name: CURRENT_ADMIN.name, avatarUrl: "/images/signin-image-13.jpg", isAdmin: true };

export const planLabel = (plan: keyof typeof PLANS) => PLANS[plan].name.replace("DANG", "Dang");

/** Anyone the admin can message: members from the members store, plus the admin team. */
export function memberParticipant(id: string): Participant | undefined {
  const m = memberStore.find((x) => x.id === id);
  return m ? { id: m.id, name: m.name, avatarUrl: m.avatarUrl, subtitle: planLabel(m.plan), memberId: m.id } : undefined;
}
export function teamParticipant(id: string): Participant | undefined {
  const a = adminStore.find((x) => x.id === id);
  return a ? { id: a.id, name: a.name, avatarUrl: a.avatarUrl, subtitle: a.role === "owner" ? "Founder" : ROLE_LABEL[a.role] } : undefined;
}

let seq = 0;
function msg(from: "me" | Participant, body: string, minutesAgo: number, extra: Partial<ChatMessage> = {}): ChatMessage {
  seq += 1;
  const author = from === "me" ? ME : { id: from.id, name: from.name, avatarUrl: from.avatarUrl, isAdmin: false };
  return { id: `dm-${seq}`, author, body, at: ago(minutesAgo), attachments: [], reactions: [], ...extra };
}

function convo(kind: Conversation["kind"], p: Participant | undefined, unread: number, lines: Array<["me" | "them", string, number]>): Conversation | null {
  if (!p) return null;
  return {
    id: `c-${kind}-${p.id}`,
    kind,
    with: p,
    unread,
    muted: false,
    messages: lines.map(([who, body, m]) => {
      const out = msg(who === "me" ? "me" : p, body, m);
      // Team members are admins too.
      if (who === "them" && kind === "team") out.author.isAdmin = true;
      return out;
    }),
  };
}

// The first few members in the store get a seeded thread each.
const [m1, m2, m3, m4, m5, m6] = memberStore;

export const conversationStore: Conversation[] = [
  convo("member", m1 && memberParticipant(m1.id), 2, [
    ["them", "Hi, I renewed this morning but the app still says my plan expired. Can you check?", 190],
    ["me", "Hi! Let me take a look at your account now.", 175],
    ["me", "I can see the payment. It is still pending with your bank, it should clear within 72 hours. Your access is extended while we wait.", 170],
    ["them", "Thank you so much 🙏", 14],
    ["them", "Should I try paying again or wait?", 12],
  ]),
  convo("member", m2 && memberParticipant(m2.id), 1, [
    ["me", "Hi, thanks for hosting the Wealth Building session last week. Would you like to do another in December?", 1500],
    ["them", "Yes please! Any Saturday works for me.", 45],
  ]),
  convo("team", teamParticipant("nifemi"), 1, [
    ["them", "Can you check the crisis signal from this morning when you are free?", 70],
    ["me", "On it.", 65],
    ["them", "Thanks. I have sent the check-in already.", 30],
  ]),
  convo("member", m3 && memberParticipant(m3.id), 0, [
    ["them", "Where do I find the replay of the Money Basics class?", 3000],
    ["me", "It is under Learning Hub › Courses › Money basics. The replay is the last lesson.", 2900],
    ["them", "Found it, thank you!", 2880],
  ]),
  convo("team", teamParticipant("ridwan"), 1, [
    ["them", "Three makeup services are merged into Bridal makeup now.", 2200],
    ["them", "Can you announce the new Side Hustle space on Friday?", 300],
  ]),
  convo("member", m4 && memberParticipant(m4.id), 0, [
    ["me", "Welcome to DANG! Let us know if you need anything as you settle in.", 6000],
    ["them", "Thank you, I love it here already 💜", 5900],
  ]),
  convo("team", teamParticipant("ifedayo"), 0, [
    ["them", "Great work on the launch this week.", 4400],
    ["me", "Thank you! The team pulled it off.", 4390],
  ]),
  convo("member", m5 && memberParticipant(m5.id), 0, [["me", "Hi, your Glow Serum tester box ships tomorrow. Tracking will come by email.", 8000]]),
  convo("member", m6 && memberParticipant(m6.id), 0, [
    ["them", "Is the Lagos hangout still on for the 15th?", 9500],
    ["me", "Yes it is. 11am at the Ikoyi venue.", 9400],
  ]),
].filter((c): c is Conversation => c !== null);
