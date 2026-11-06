import { memberStore } from "@/features/members/data/mock";
import type { PlanId } from "@/features/members/types";
import type { Announcement, Channel, HelpCategory, HelpQuestion, OpenTarget, Ticket, TicketMember, TicketMessage, TicketPriority, TicketStatus, Tier } from "../types";

const MIN = 60_000;
const DAY = 86_400_000;
const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * MIN).toISOString();
/** Lagos clock time `days` from today (negative = past). */
const day = (days: number, hh: number, mm = 0) => {
  const d = new Date(NOW + days * DAY);
  d.setUTCHours(hh - 1, mm, 0, 0);
  return d.toISOString();
};
const on = (date: string, hh = 10, mm = 0) => new Date(`${date}T${String(hh - 1).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00.000Z`).toISOString();

export const ME_ID = "me";
export const ALL_MEMBERS = 2102;
export const TIER_COUNT: Record<Tier, number> = { baby: 412, boss: 872, leader: 818 };
export const TIER_LABEL: Record<Tier, string> = { baby: "Dang Baby", boss: "Dang Boss", leader: "Dang Leader" };
export const CHANNEL_LABEL: Record<Channel, string> = { push: "Push", in_app: "In-app", email: "Email" };

export const SPACES = [
  { id: "sp-wealth", name: "Wealth Building", members: 424 },
  { id: "sp-inner", name: "Inner Circle", members: 96, private: true },
  { id: "sp-freedom", name: "Financial Freedom", members: 389 },
  { id: "sp-hustle", name: "Side Hustle", members: 211 },
  { id: "sp-wellness", name: "Wellness", members: 318 },
];

export const OPEN_TARGETS: OpenTarget[] = [
  { id: "drop-glow", group: "Dang Lifestyle", label: "Glow Serum drop", detail: "Early access · live until 12 Oct" },
  { id: "drop-oud", group: "Dang Lifestyle", label: "Oud Parfum — 20% off", detail: "Scheduled for 02 Nov" },
  { id: "sp-wealth", group: "Spaces", label: "Wealth Building", detail: "424 members" },
  { id: "sp-inner", group: "Spaces", label: "Inner Circle", detail: "96 members · private" },
  { id: "ev-live", group: "Events", label: "Live with Ifedayo", detail: "29 Oct, 7:00 PM WAT" },
  { id: "ev-brunch", group: "Events", label: "Community Brunch", detail: "15 Nov, 11:00 AM WAT" },
  { id: "co-negotiate", group: "Courses", label: "Negotiating your value", detail: "8 lessons · free for Leader" },
  { id: "co-money", group: "Courses", label: "Money basics", detail: "6 lessons" },
];

/* ---------------- Announcements ---------------- */

let aSeq = 0;
const ann = (a: Omit<Announcement, "id" | "updatedAt"> & { updatedAt?: string }): Announcement => ({ id: `ann-${(aSeq += 1)}`, updatedAt: a.at ?? ago(60), ...a });

const DESIGNED_ANN: Announcement[] = [
  ann({ title: "Glow Serum drops at 6PM today", message: "Members get 48 hours before the public. Tap to shop the drop.", channels: ["push", "in_app"], audience: { kind: "all" }, opensId: "drop-glow", status: "sent", at: day(-22, 18), reached: 2102, opened: 1410 }),
  ann({ title: "Live with Ifedayo starts in 30 minutes", message: "Join us in the Wealth Building room.", channels: ["push"], audience: { kind: "all" }, opensId: "ev-live", status: "sent", at: day(-24, 19, 30), reached: 2102, opened: 1302 }),
  ann({ title: "Founding member spots close tonight", message: "Last call for the first 500 sisters.", channels: ["push", "in_app"], audience: { kind: "tiers", tiers: ["baby"] }, opensId: null, status: "sent", at: day(-26, 9), reached: 412, opened: 268 }),
  ann({ title: "Your November reflections are ready", message: "Fourteen new morning readings in the Hub.", channels: ["in_app"], audience: { kind: "all" }, opensId: null, status: "sent", at: day(-2, 6), reached: 2102, opened: 1186 }),
  ann({ title: "Scheduled maintenance this Saturday", message: "The app will be down 2:00 to 4:00 AM WAT.", channels: ["push", "in_app"], audience: { kind: "all" }, opensId: null, status: "scheduled", at: day(4, 10) }),
  ann({ title: "New course: Negotiating your value", message: "Free for every Dang Leader this month.", channels: ["push"], audience: { kind: "tiers", tiers: ["leader"] }, opensId: "co-negotiate", status: "scheduled", at: day(2, 8) }),
  ann({ title: "Sisters near you just opened in Abuja", message: "Twelve new sisters within 10km of you.", channels: ["push", "in_app"], audience: { kind: "all" }, opensId: null, status: "scheduled", at: day(5, 12) }),
  ann({ title: "Oud Parfum is 20% off this weekend", message: "Members only, while stock lasts.", channels: ["push"], audience: { kind: "tiers", tiers: ["boss", "leader"] }, opensId: "drop-oud", status: "scheduled", at: day(1, 9) }),
  ann({ title: "Welcome to the Inner Circle", message: "", channels: [], audience: { kind: "tiers", tiers: ["leader"] }, opensId: "sp-inner", status: "draft", updatedAt: ago(300) }),
];

const OLD_TITLES = [
  ["Sunday check in is live", "Come and say how your week went."],
  ["New space: Side Hustle", "Share what you are building."],
  ["Your streak is waiting", "Two minutes keeps it going."],
  ["Event reminder: Community Brunch", "Saturday at 11am, Ikoyi."],
  ["Payment reminder", "Your renewal is in three days."],
  ["Ifedayo posted a new reading", "On rest, and what it costs."],
];
const old: Announcement[] = Array.from({ length: 44 }, (_, i) => {
  const [title, message] = OLD_TITLES[i % OLD_TITLES.length]!;
  const tiers: Tier[][] = [["baby"], ["boss"], ["leader"]];
  const audience = i % 3 === 0 ? { kind: "tiers" as const, tiers: tiers[i % 3]! } : { kind: "all" as const };
  const reached = audience.kind === "all" ? 2102 - (i % 5) * 9 : TIER_COUNT[audience.tiers[0]!];
  return ann({ title, message, channels: i % 4 === 0 ? ["in_app"] : ["push", "in_app"], audience, opensId: null, status: "sent", at: day(-(27 + Math.floor(i * 1.4)), 9 + (i % 9)), reached, opened: Math.round(reached * (0.55 + (i % 7) / 50)) });
});
// A few drafts so the Draft filter has something.
const drafts = ["Holiday hours", "Survey: what should we build next?", "Merch pre-orders"].map((title, i) =>
  ann({ title, message: "", channels: [], audience: { kind: "all" }, opensId: null, status: "draft", updatedAt: ago(1440 * (i + 2)) })
);

export const announcementStore: Announcement[] = [...DESIGNED_ANN, ...old, ...drafts];

/* ---------------- Help Centre ---------------- */

export const CATEGORY_COLORS = ["#6660e0", "#1f9d63", "#d6479b", "#2f6fe0", "#d9772e", "#1f9d83", "#8a3fe0"];

export const categoryStore: HelpCategory[] = [
  { id: "cat-account", name: "Account and Profile", description: "Signing in, your handle, photos and notifications", icon: "user", color: "#6660e0", visible: true },
  { id: "cat-billing", name: "Membership & Billing", description: "Plans, renewals, declined payments and refunds", icon: "card", color: "#1f9d63", visible: true },
  { id: "cat-messages", name: "Messages & Connections", description: "DMs, following and blocking", icon: "message", color: "#d6479b", visible: true },
  { id: "cat-learning", name: "Learning Hub", description: "Courses, videos and certificates", icon: "book", color: "#2f6fe0", visible: true },
  { id: "cat-events", name: "Events & Hangouts", description: "Tickets, RSVPs and live sessions", icon: "calendar", color: "#d9772e", visible: true },
  { id: "cat-privacy", name: "Privacy & Security", description: "Anonymous posts, reporting and your data", icon: "shield", color: "#1f9d83", visible: true },
  { id: "cat-community", name: "Community & Private Circles", description: "Spaces, the Inner Circle and guidelines", icon: "users", color: "#8a3fe0", visible: true },
];

let qSeq = 0;
const q = (categoryId: string, question: string, answer: string, o: Partial<HelpQuestion> = {}): HelpQuestion => {
  qSeq += 1;
  return {
    id: `q-${qSeq}`,
    categoryId,
    question,
    answer,
    status: "published",
    updatedAt: on("2026-10-12", 16, 18),
    updatedBy: "Ridwan",
    createdAt: on("2026-09-01"),
    views: 200 + ((qSeq * 137) % 900),
    helpful: 78 + (qSeq % 15),
    order: qSeq,
    ...o,
  };
};

const billing: HelpQuestion[] = [
  q(
    "cat-billing",
    "Why was my payment declined?",
    "Most declines come from your bank, not from DANG. Check that your card is enabled for online payments and that there is enough in the account, then try again from Settings → Membership → Retry payment. If it fails a second time, contact support and we will hold your membership while we look into it.",
    { views: 980, helpful: 91, updatedAt: on("2026-10-12", 16, 18) }
  ),
  q("cat-billing", "What should I do if my payment is declined?", "Try again from Settings → Membership. If your bank keeps declining, call them to allow online payments, or use a different card.", { views: 642, helpful: 88 }),
  q("cat-billing", "Can I update my billing information after a declined payment?", "Yes. Go to Settings → Membership → Payment method, add the new card and tap Retry payment.", { views: 410, helpful: 84, updatedAt: on("2026-10-09") }),
  q("cat-billing", "How do I retry a declined payment?", "Open Settings → Membership and tap Retry payment. You have seven days before access pauses.", { views: 388, helpful: 90, updatedAt: on("2026-10-09") }),
  q("cat-billing", "How do I cancel or pause my membership?", "Settings → Membership → Manage. Pausing keeps your streak and your spaces for up to three months.", { views: 1204, helpful: 79, updatedBy: "Nifemi", updatedAt: on("2026-10-02") }),
  q("cat-billing", "What happens to my streak if my payment fails?", "", { status: "draft", views: 0, helpful: 0, createdAt: on("2026-10-24") }),
];

const GENERIC: Record<string, string[]> = {
  "cat-account": ["How do I change my handle?", "How do I change my profile photo?", "I am not getting notifications", "How do I sign in on a new phone?"],
  "cat-messages": ["How do I block somebody?", "Who can message me?", "How do I follow a sister?", "Can I delete a message I sent?", "Why can I not send a DM?"],
  "cat-learning": ["Where are my certificates?", "A course video will not load", "Can I download lessons?", "How do I restart a course?", "Which courses are free?"],
  "cat-events": ["How do I RSVP?", "Can I get a refund for an event?", "Where do I find the livestream link?", "Can I bring a guest?", "How do hangouts work?", "What if an event is cancelled?"],
  "cat-privacy": ["Are anonymous posts really anonymous?", "How do I report a post?", "Someone is using my photos", "How do I download my data?", "How do I delete my account?", "Who can see my profile?", "What happens when I report somebody?"],
  "cat-community": ["How do I join a space?", "What is the Inner Circle?", "Why can I not see a space?", "How do I leave a space?", "Where are the community guidelines?"],
};

export const questionStore: HelpQuestion[] = [
  ...billing,
  ...Object.entries(GENERIC).flatMap(([cat, qs]) =>
    qs.map((text, i) =>
      q(cat, text, `${text.replace(/\?$/, "")}: here is how. Open the app, go to Settings and follow the steps for this. If it still does not work, contact support.`, {
        status: i === qs.length - 1 && (cat === "cat-learning" || cat === "cat-privacy" || cat === "cat-events") ? "draft" : "published",
        updatedBy: ["Ridwan", "Nifemi", "Ayo"][i % 3]!,
        updatedAt: on(`2026-10-${String(1 + (i * 3) % 27).padStart(2, "0")}`),
      })
    )
  ),
];

/* ---------------- Support ---------------- */

function memberFor(name: string, plan: PlanId, avatar: string, extra: Partial<TicketMember> = {}): TicketMember {
  const m = memberStore.find((x) => x.name === name);
  const first = name.split(" ")[0]!.toLowerCase();
  return {
    name,
    avatarUrl: m?.avatarUrl ?? avatar,
    plan: m?.plan ?? plan,
    memberId: m?.id,
    email: m?.email ?? `${first}.${name.split(" ")[1]?.[0]?.toLowerCase() ?? "x"}@gmail.com`,
    phone: m?.phone ?? "+234 803 552 1094",
    location: m?.location ?? "Lagos, Nigeria",
    streakDays: 12 + (name.length * 3) % 40,
    since: on("2026-07-04"),
    membership: "active",
    lastPayment: { ok: true, at: on("2026-10-12") },
    renewsAt: on("2026-11-12"),
    previousTickets: name.length % 4,
    ...extra,
  };
}

let tSeq = 2041;
let mSeq = 0;
const msg = (from: TicketMessage["from"], body: string, at: string, o: Partial<TicketMessage> = {}): TicketMessage => ({ id: `msg-${(mSeq += 1)}`, from, body, at, attachments: [], ...o });

function ticket(t: Omit<Ticket, "id" | "messages" | "firstReplyMinutes" | "source"> & { messages?: TicketMessage[]; preview: string; firstReplyMinutes?: number | null; source?: Ticket["source"] }): Ticket {
  const { preview, ...rest } = t;
  return {
    id: `TKT-${tSeq--}`,
    source: "Help Centre",
    firstReplyMinutes: t.assigneeId ? 18 : null,
    messages: t.messages ?? [msg("member", preview, t.createdAt)],
    ...rest,
  };
}

const amara = memberFor("Amara Johnson", "leader", "/images/signin-image-13.jpg", {
  email: "amara.j@gmail.com",
  phone: "+234 803 552 1094",
  location: "Lagos, Nigeria",
  streakDays: 42,
  lastPayment: { ok: false, at: on("2026-10-26") },
  renewsAt: on("2026-11-12"),
  previousTickets: 3,
});

const DESIGNED_TICKETS: Ticket[] = [
  ticket({
    subject: "My payment was declined twice",
    categoryId: "cat-billing",
    priority: "high",
    status: "open",
    assigneeId: "ridwan",
    member: amara,
    createdAt: ago(42),
    updatedAt: ago(8),
    preview: "",
    firstReplyMinutes: 9,
    messages: [
      msg("member", "Hi, I tried to renew my plan this morning and my GTB card was declined twice. The money left my account the second time but the app still says my membership has expired. Please help, I do not want to lose my streak.", ago(42), {
        attachments: [{ id: "att-1", name: "payment-error.png", sizeKb: 248 }],
      }),
      msg("admin", "Hi Amara, thank you for flagging this. I can see two attempts on 26 October. The first was declined by your bank and the second is sitting as a pending authorisation, which is why it left your account. It should reverse within 72 hours. I have extended your membership manually so you keep your streak while we sort this out.", ago(33), { authorId: "ridwan" }),
      msg("member", "Thank you so much. Should I try paying again now or wait for the reversal first?", ago(26)),
      msg("admin", "Third Paystack timeout from a GTB card this week. Sending the reference to the engineering team so they can check the retry logic.", ago(20), { authorId: "ayo", internal: true }),
    ],
  }),
  ticket({ subject: "I cannot see the Inner Circle space", categoryId: "cat-community", priority: "normal", status: "open", assigneeId: "ridwan", member: memberFor("Chidinma Okafor", "boss", "/images/signin-image-11.jpg"), createdAt: ago(90), updatedAt: ago(26), preview: "It was there yesterday and now it is gone from my spaces list." }),
  ticket({ subject: "Someone is using my photos", categoryId: "cat-privacy", priority: "high", status: "open", assigneeId: "ayo", member: memberFor("Temi Adeyemi", "baby", "/images/signin-image-12.jpg"), createdAt: ago(120), updatedAt: ago(60), preview: "There is an account posting my pictures and asking people for money." }),
  ticket({ subject: "Course video will not load", categoryId: "cat-learning", priority: "normal", status: "open", assigneeId: null, member: memberFor("Zainab Bello", "boss", "/images/signin-image-3.png"), createdAt: ago(130), updatedAt: ago(120), preview: "Negotiating your value, lesson 3 is just spinning." }),
  ticket({ subject: "Refund for the Lagos hangout", categoryId: "cat-billing", priority: "high", status: "waiting", assigneeId: "ridwan", member: memberFor("Funke Alabi", "leader", "/images/signin-image-5.png"), createdAt: ago(400), updatedAt: ago(180), preview: "I paid twice by mistake on Sunday." }),
  ticket({ subject: "How do I change my handle?", categoryId: "cat-account", priority: "low", status: "waiting", assigneeId: "ayo", member: memberFor("Nkechi Eze", "baby", "/images/signin-image-18.jpg"), createdAt: ago(600), updatedAt: ago(300), preview: "I spelt my name wrong at sign up." }),
  ticket({ subject: "Not getting any notifications", categoryId: "cat-account", priority: "normal", status: "resolved", assigneeId: "ridwan", member: memberFor("Simi Balogun", "boss", "/images/signin-image-14.png"), createdAt: ago(1700), updatedAt: ago(1500), preview: "I have push turned on but nothing comes through." }),
  ticket({ subject: "Tester application never answered", categoryId: "cat-events", priority: "low", status: "resolved", assigneeId: "ayo", member: memberFor("Aisha Aminu", "leader", "/images/signin-image-16.png"), createdAt: ago(1800), updatedAt: ago(1600), preview: "I applied for the Glow Serum test in September." }),
];

const T_SUBJECTS: Array<[string, string, string]> = [
  ["cat-billing", "Charged after cancelling", "My card was charged a day after I cancelled."],
  ["cat-messages", "Cannot send DMs", "The send button is greyed out."],
  ["cat-events", "Where is the livestream link?", "The event starts in an hour and I have no link."],
  ["cat-learning", "Certificate has the wrong name", "It shows my old surname."],
  ["cat-account", "Locked out after changing phones", "The code never arrives."],
  ["cat-privacy", "How anonymous is Confessions?", "Can moderators see who posted?"],
  ["cat-community", "Space join request pending", "I asked to join Wealth Building last week."],
];
const T_PEOPLE: Array<[string, PlanId, string]> = [
  ["Kemi Lawson", "boss", "/images/signin-image-6.png"],
  ["Ada Obi", "baby", "/images/signin-image-4.png"],
  ["Yetunde Smith", "leader", "/images/signin-image-10.png"],
  ["Halima Sule", "boss", "/images/signin-image-15.png"],
  ["Bisi Ola", "baby", "/images/signin-image-7.png"],
  ["Rita Eze", "leader", "/images/signin-image-4.png"],
];
const ASSIGNEES = [null, ME_ID, "nifemi", null, ME_ID, "ridwan", null, ME_ID, "ayo", null, ME_ID, "nifemi", null, ME_ID, "ridwan", "nifemi"];

const recent: Ticket[] = Array.from({ length: 16 }, (_, i) => {
  const [cat, subject, preview] = T_SUBJECTS[i % T_SUBJECTS.length]!;
  const [name, plan, avatar] = T_PEOPLE[i % T_PEOPLE.length]!;
  const status: TicketStatus = i % 6 === 5 ? "waiting" : i % 7 === 6 ? "resolved" : "open";
  const minutes = 200 + i * 410;
  return ticket({
    subject,
    categoryId: cat,
    priority: (["normal", "high", "low", "normal"] as TicketPriority[])[i % 4]!,
    status,
    assigneeId: ASSIGNEES[i] ?? null,
    member: memberFor(name, plan, avatar),
    createdAt: ago(minutes + 60),
    updatedAt: ago(minutes),
    preview,
  });
});

const olderResolved: Ticket[] = Array.from({ length: 54 }, (_, i) => {
  const [cat, subject, preview] = T_SUBJECTS[(i + 3) % T_SUBJECTS.length]!;
  const [name, plan, avatar] = T_PEOPLE[(i + 2) % T_PEOPLE.length]!;
  const minutes = 1440 * (8 + i);
  return ticket({ subject, categoryId: cat, priority: "normal", status: "resolved", assigneeId: ["ridwan", "ayo", "nifemi"][i % 3]!, member: memberFor(name, plan, avatar), createdAt: ago(minutes + 300), updatedAt: ago(minutes), preview });
});

export const ticketStore: Ticket[] = [...DESIGNED_TICKETS, ...recent, ...olderResolved];
