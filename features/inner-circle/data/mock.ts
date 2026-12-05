import { CURRENT_ADMIN } from "@/config/current-admin";
import { memberStore } from "@/features/members/data/mock";
import type { ChatAuthor, ChatMessage, CircleSettings, Defaulter, Meeting, Schedule, Strike } from "../types";

const HOUR = 3_600_000;
const NOW = Date.now();
const at = (hoursFromNow: number) => new Date(NOW + hoursFromNow * HOUR).toISOString();

/** Inner Circle = members on the top tiers. Shares records with the Members module. */
export const isInnerCircle = (planId: string) => planId === "leader" || planId === "boss";

export const ADMIN_AUTHOR: ChatAuthor = {
  id: CURRENT_ADMIN.id,
  name: CURRENT_ADMIN.name,
  avatarUrl: CURRENT_ADMIN.avatarUrl,
  isAdmin: true,
};

const byName = (name: string): ChatAuthor => {
  const m = memberStore.find((x) => x.name === name) ?? memberStore[0]!;
  return { id: m.id, name: m.name, avatarUrl: m.avatarUrl, isAdmin: false };
};
/** The founder posts as an admin; she is not a member record. */
const IFEDAYO: ChatAuthor = { id: "ifedayo", name: "Ifedayo", avatarUrl: "/images/signin-image-12.jpg", isAdmin: true };
const AMINA = byName("Amina Giwa");

export const CHAT = {
  id: "inner-circle",
  name: "Inner Circle",
  subtitle: "Exclusive Members",
};

let n = 0;
const msg = (
  author: ChatAuthor,
  body: string,
  hoursAgo: number,
  extra: Partial<ChatMessage> = {}
): ChatMessage => ({
  id: `icm-${++n}`,
  author,
  body,
  at: at(-hoursAgo),
  attachments: [],
  reactions: [],
  ...extra,
});

/** Oldest first. The design's thread. */
export const messageStore: ChatMessage[] = [
  msg(AMINA, "Reminder: tomorrow’s roundtable is all about negotiating your worth. Bring one question you’ve been afraid to ask. 💜", 170, {
    attachments: [
      { id: "a1", kind: "file", label: "Web Design Project" },
      { id: "a2", kind: "file", label: "Figma App Prototype" },
    ],
    reactions: [
      { emoji: "❤️", count: 22, mine: false },
      { emoji: "👍", count: 241, mine: false },
      { emoji: "😊", count: 55, mine: false },
    ],
  }),
  msg(IFEDAYO, "Count me in! I’ve got a salary conversation coming up next week and I need this.", 169.5),
  msg(AMINA, "", 169, { imageUrl: "/images/shola-live-event.jpg" }),
  msg(AMINA, "Slides from last month’s session are now in Shared Media. Shout if you can’t find them!", 125, {
    attachments: [
      { id: "a3", kind: "link", label: "Project Link", url: "https://dang.app/notes" },
      { id: "a4", kind: "image", label: "Web Design Image" },
    ],
  }),
  msg(AMINA, "Can we also touch on equity and side businesses? I’ve been thinking about it all week.", 124, { reactions: [{ emoji: "❤️", count: 8, mine: false }] }),
  msg(AMINA, "Loved last night’s audio room — thank you Ife for hosting 🙌", 2, {
    reactions: [
      { emoji: "👍", count: 22, mine: false },
      { emoji: "😊", count: 8, mine: false },
    ],
  }),
];

export const scheduleStore: Schedule[] = [
  { id: "s1", title: "Monthly Checkin", at: at(30), reminder: false },
  { id: "s2", title: "Upcoming Presentation", at: at(72), reminder: true },
];

const avatars = (start: number) =>
  [0, 1, 2].map((k) => memberStore[(start + k * 5) % memberStore.length]!.avatarUrl ?? "");

let meetingCount = 0;
const meeting = (
  title: string,
  hoursFromNow: number,
  extra: Partial<Meeting> = {}
): Meeting => {
  meetingCount += 1;
  const host = memberStore[meetingCount % memberStore.length]!;
  return {
    id: `meet-${meetingCount}`,
    title,
    category: "Leadership",
    description: "An intimate session for Inner Circle members.",
    format: "video",
    hostName: "Aisha Aminu",
    hostAvatarUrl: host.avatarUrl,
    listening: 0,
    startsAt: at(hoursFromNow),
    endsAt: at(hoursFromNow + 1.5),
    status: hoursFromNow <= 0 ? "live" : "upcoming",
    interested: 12 + ((meetingCount * 7) % 30),
    interestedAvatars: avatars(meetingCount),
    reminded: false,
    notify: true,
    record: true,
    published: true,
    likes: 112,
    replies: 26,
    ...extra,
  };
};

const ROUNDTABLE = "An intimate monthly conversation exploring leadership, personal growth, and the experiences of women building meaningful careers, businesses, and communities.";

export const meetingStore: Meeting[] = [
  meeting("Women & Leadership Monthly Roundtable", -0.75, { hostName: "Aisha Aminu", description: ROUNDTABLE, listening: 24, interested: 241 }),
  meeting("Brand Building Masterclass", -0.75, { category: "Business", hostName: "Ifedayo Agoro", description: "How to build a brand people remember, from naming to the first hundred customers.", listening: 24, interested: 188 }),
  meeting("Wellness Circle Hangout", -0.75, { category: "Wellness", hostName: "Fereedah Bello", format: "audio", description: "A slow hour to check in, breathe and talk about rest without guilt.", listening: 24, interested: 96 }),
  meeting("Women & Leadership Monthly Roundtable", 22, { hostName: "Aisha Aminu", description: ROUNDTABLE, interested: 24 }),
  meeting("Brand Building Masterclass", 23, { category: "Business", hostName: "Ifedayo Agoro", interested: 24 }),
  meeting("Wellness Circle Hangout", 24, { category: "Wellness", hostName: "Fereedah Bello", format: "in_person", interested: 24 }),
];

export const MEETING_CATEGORIES = ["Leadership", "Finance", "Business", "Wellness", "Tech", "Career"] as const;

/* ---------- Circle settings, rules and strikes ---------- */

export const circleSettings: CircleSettings = {
  name: "Inner Circle",
  tagline: "Officially wealthy women. 💰",
  privacy: "private",
  canInvite: true,
  showMemberList: true,
  guidelinesOn: true,
  requireAccept: true,
  guidelines: [
    { id: "g1", text: "Be respectful and supportive of fellow members." },
    { id: "g2", text: "Stay on topic — careers, money, business and wellbeing." },
    { id: "g3", text: "What’s shared in the circle stays in the circle." },
    { id: "g4", text: "No spam, self-promotion or unsolicited DMs." },
  ],
  whoCanPost: "all",
  slowMode: "30s",
  allowLinks: false,
  allowMedia: true,
  allowVoice: true,
  audioRooms: "admins_hosts",
  quietPeriod: "24h",
  blocked: ["crypto giveaway", "DM me for promo", "WhatsApp me", "guaranteed returns", "forex signals"],
  onMatch: "hide_notify",
  autoFlag: true,
  strikeReset: "30",
  emailMember: true,
};

/** Circle admins (member ids) besides the DANG team. */
export const circleAdmins = new Set<string>();
/** member id → ISO time the mute ends. */
export const mutedUntil = new Map<string, string>();
/** Suspended inside the circle only (the DANG account is untouched). */
export const circleSuspended = new Set<string>();

const memberId = (name: string) => memberStore.find((m) => m.name === name)?.id ?? "";
const TARA = memberId("Tara Durotoye");
const BISI = memberId("Bisi Adewale");
const KEMI = memberId("Kemi Adetola");

export const strikeStore: Strike[] = [
  { id: "st-1", memberId: TARA, rule: "No buying or selling signals", quote: "Join my VIP forex signals group, guaranteed returns", at: at(-16 * 24 - 2), consequence: "warning" },
  { id: "st-2", memberId: TARA, rule: "No spam or self-promotion", quote: "DM me for promo — 50% off this week only!", at: at(-22), consequence: "muted" },
];
mutedUntil.set(TARA, new Date(NOW + 2 * HOUR).toISOString());

export const defaulterStore: Defaulter[] = [
  { id: "d1", memberId: BISI, name: "Bisi Adewale", kind: "blocked", detail: "Link blocked · Allow links is off", at: at(-2) },
  { id: "d2", memberId: TARA, name: "Tara Durotoye", kind: "warned", detail: "Warning · Blocked phrase “DM me for promo”", at: at(-22) },
  { id: "d3", memberId: KEMI, name: "Kemi Adetola", kind: "held", detail: "Slow mode · 4 messages held", at: at(-50) },
  // Older ones that make up the week's counts (12 blocked, 3 warned, 1 muted).
  ...Array.from({ length: 11 }, (_, i): Defaulter => ({ id: `d-b${i}`, memberId: BISI, name: "Bisi Adewale", kind: "blocked", detail: "Link blocked · Allow links is off", at: at(-60 - i * 9) })),
  { id: "d-w1", memberId: KEMI, name: "Kemi Adetola", kind: "warned", detail: "Warning · Off topic selling", at: at(-80) },
  { id: "d-w2", memberId: BISI, name: "Bisi Adewale", kind: "warned", detail: "Warning · Repeated link", at: at(-100) },
  { id: "d-m1", memberId: TARA, name: "Tara Durotoye", kind: "muted", detail: "Muted 24 hours · second strike", at: at(-21.9) },
];

