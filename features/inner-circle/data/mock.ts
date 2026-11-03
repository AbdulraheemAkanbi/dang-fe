import { CURRENT_ADMIN } from "@/config/current-admin";
import { memberStore } from "@/features/members/data/mock";
import type { ChatAuthor, ChatMessage, Meeting, Schedule } from "../types";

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

const person = (i: number, isAdmin = false): ChatAuthor => {
  const m = memberStore[i % memberStore.length]!;
  return { id: m.id, name: m.name, avatarUrl: m.avatarUrl, isAdmin };
};
const IFEDAYO: ChatAuthor = { ...person(3, true), name: "Ifedayo" };
const AMINA = { ...person(1), name: "Amina Giwa" };
const AISHA = { ...person(0), name: "Aisha Aminu" };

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

/** Oldest first. */
export const messageStore: ChatMessage[] = [
  msg(AMINA, "Welcome to the circle, everyone. This is a safe space to share wins, ask for help and plan our monthly roundtables.", 120, {
    attachments: [
      { id: "a1", kind: "file", label: "Circle guidelines.pdf" },
      { id: "a2", kind: "link", label: "Roundtable notes", url: "https://dang.app/notes" },
    ],
    reactions: [
      { emoji: "❤️", count: 22, mine: false },
      { emoji: "👍", count: 241, mine: false },
      { emoji: "😊", count: 55, mine: false },
    ],
  }),
  msg(IFEDAYO, "So glad to have you all here.", 119),
  msg(AMINA, "", 118, { imageUrl: "/images/shola-live-event.jpg" }),
  msg(AMINA, "Sharing the deck from last week’s session on pricing your first offer. Let me know what you think of slide 12.", 50, {
    attachments: [
      { id: "a3", kind: "link", label: "Session recording", url: "https://dang.app/recording" },
      { id: "a4", kind: "file", label: "Pricing deck.pdf" },
    ],
  }),
  msg(person(5), "This was so helpful, thank you!", 49, { reactions: [{ emoji: "❤️", count: 8, mine: false }] }),
  msg(AISHA, "Reminder: our Women & Leadership roundtable is tomorrow at 7 PM. Bring one question you’re stuck on this month.", 2, {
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

export const meetingStore: Meeting[] = [
  meeting("Women & Leadership Monthly Roundtable", 22, { interested: 24 }),
  meeting("Women & Financial Independence", -0.3, { category: "Finance", interested: 31 }),
  meeting("Brand Building Masterclass", 50, { category: "Business" }),
  meeting("Wellness Circle Hangout", 96, { category: "Wellness", format: "in_person" }),
  meeting("Tech & Innovation Panel", 140, { category: "Tech" }),
  meeting("Investor Readiness Clinic", 190, { category: "Finance", format: "audio" }),
];

export const MEETING_CATEGORIES = ["Leadership", "Finance", "Business", "Wellness", "Tech", "Career"] as const;
