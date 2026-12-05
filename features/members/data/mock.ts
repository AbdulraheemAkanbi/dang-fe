import type { BusinessProfile, Member, MemberActivity, MemberDetail, MembershipRecord, MemberSpace, MemberStatus, Payment, Plan, PlanId, Session } from "../types";

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", description: "Public feed and open events", price: 0, interval: "month" },
  baby: { id: "baby", name: "DANG Baby", description: "Community access and public events", price: 10_000, interval: "month" },
  boss: { id: "boss", name: "DANG Boss", description: "Everything in Baby plus masterclasses and member pricing", price: 20_000, interval: "month" },
  leader: { id: "leader", name: "DANG Leader", description: "All access, inner circle, mentoring and premium programmes", price: 96_000, interval: "year" },
};

const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const PEOPLE = [
  ["Amara Johnson", "aisha"],
  ["Olayinka Ademola", "olaade"],
  ["Bisola Aileyeso", "bisola"],
  ["Anna Badmus", "annab"],
  ["Aisha Lawal", "aishal"],
  ["Ngozi Okafor", "ngozi"],
  ["Temi Bello", "temib"],
  ["Chioma Eze", "chioma"],
  ["Funke Adeyemi", "funke"],
  ["Zara Obi", "zarao"],
  ["Halima Sani", "halimas"],
  ["Kemi Adebayo", "kemiade"],
] as const;

/** Members who appear in moderation reports, so "Open her profile" lands on a real member. */
const REPORTED: ReadonlyArray<readonly [string, string]> = [
  ["Chidinma Okafor", "chidinma.o"],
  ["Temi Adeyemi", "temi.a"],
  ["Zainab Bello", "zainab.b"],
  ["Funke Alabi", "funke.a"],
  ["Nkechi Eze", "nkechi.e"],
  ["Simi Balogun", "simi.b"],
  ["Aisha Aminu", "aisha.a"],
  ["Kemi Adeoye", "kemi.adeoye"],
  ["Bisi Ola", "bisi.ola"],
  ["Halima Sule", "halima.s"],
  ["Ngozi Uche", "ngozi.u"],
  ["Amara J. Official", "amara.co"],
  ["Bimpe Ojo", "bimpe.o"],
  ["Lola Hassan", "lola.h"],
  ["Tobi Ayo", "tobi.ayo"],
  ["Dami Kola", "dami.k"],
  ["Rita Okon", "rita.o"],
  ["Seun Ige", "seun.i"],
  ["Joy Mba", "joy.mba"],
  // Repliers on "Morning reflection: on rest".
  ["Kemi Adeyemi", "kemi.adeyemi"],
  ["Angela Obi", "angela.obi"],
  // Inner Circle designs. Positions matter: 33 = Boss, 37/40 = Leader, 41/43 = Boss (PLAN_CYCLE).
  ["Amina Giwa", "amina.g"],
  ["Fereedah Bello", "fereedah"],
  ["Vivian Ademola", "vivian"],
  ["Chioma Ometu", "chioma.o"],
  ["Ifedayo Agoro", "ifedayo"],
  ["Daniella Okafor", "daniella"],
  ["Ifeoma Nwosu", "ifeoma.n"],
  ["Tara Durotoye", "tara"],
  ["Bisi Adewale", "bisi"],
  ["Ronke Bamidele", "ronke.b"],
  ["Kemi Adetola", "kemi.adetola"],
];
const NAMED = [...PEOPLE, ...REPORTED];

const AVATARS = [
  "/images/signin-image-12.jpg",
  "/images/signin-image-6.png",
  "/images/signin-image-13.jpg",
  "/images/signin-image-3.png",
  "/images/signin-image-14.png",
  "/images/signin-image-16.png",
  "/images/signin-image-4.png",
  "/images/signin-image-15.png",
  "/images/signin-image-10.png",
  "/images/signin-image-18.jpg",
];

const PLAN_CYCLE: PlanId[] = ["leader", "boss", "baby", "boss", "baby", "free", "baby", "leader", "free", "baby"];
const STATUS_CYCLE: MemberStatus[] = ["active", "active", "active", "inactive", "active", "active", "suspended", "active", "inactive", "active", "active"];
const LOCATIONS = ["Lagos, NG", "Abuja, NG", "Port Harcourt, NG", "Accra, GH", "London, UK"];
const INDUSTRIES = ["Finance", "Tech", "Beauty", "Media", "Health", "Fashion"];
const JOBS = ["Product Marketing Lead", "Founder & CEO", "Software Engineer", "Brand Strategist", "Financial Analyst"];

function codes(seed: number): string[] {
  return Array.from({ length: 8 }, (_, i) => {
    const n = ((seed + 7) * 7919 * (i + 3)) % 1_000_000_000;
    return n.toString(36).toUpperCase().padStart(6, "X").slice(0, 4) + "-" + ((n * 31) % 9973).toString(36).toUpperCase().padStart(4, "0");
  });
}

export const memberStore: Member[] = Array.from({ length: 64 }, (_, i) => {
  const [name, handle] = NAMED[i] ?? PEOPLE[i % PEOPLE.length] ?? PEOPLE[0];
  const first = name.split(" ")[0]!.toLowerCase();
  return {
    id: `m${i + 1}`,
    memberId: `MEM-${String(1847 + ((i * 13) % 160)).padStart(6, "0")}`,
    name,
    username: i < NAMED.length ? handle : `${handle}${i}`,
    email: `${first}.${i}@example.com`,
    phone: `+234 80${(3 + (i % 6)).toString()} 55${i % 10} ${String(1000 + i * 7).slice(-4)}`,
    avatarUrl: AVATARS[i % AVATARS.length],
    plan: PLAN_CYCLE[i % PLAN_CYCLE.length] ?? "baby",
    status: STATUS_CYCLE[i % STATUS_CYCLE.length] ?? "active",
    joinedAt: daysAgo(3 + ((i * 11) % 280)),
    lastActiveAt: i % 9 === 0 ? minutesAgo(0) : minutesAgo((i * 211) % 60_000),
    engagement: [34, 48, 85, 34, 34, 85, 85, 48, 48, 48][i % 10] ?? 50,
    content: [100, 72, 64, 90, 55][i % 5] ?? 70,
    community: [78, 60, 92, 40, 66][i % 5] ?? 70,
    location: LOCATIONS[i % LOCATIONS.length] ?? "Lagos, NG",
    industry: INDUSTRIES[i % INDUSTRIES.length] ?? "Finance",
    gender: "Female",
    dateOfBirth: new Date(Date.UTC(1985 + (i % 15), i % 12, 1 + (i % 27))).toISOString(),
    timezone: "West Africa Time (WAT)",
    jobTitle: JOBS[i % JOBS.length] ?? "Founder",
    posts: 12 + ((i * 7) % 80),
    following: 30 + ((i * 13) % 200),
    followers: 40 + ((i * 17) % 400),
    streaks: 3 + (i % 40),
    connections: 20 + ((i * 3) % 90),
    communities: 1 + (i % 5),
    twoFactor: i % 3 !== 1,
    passwordChangedAt: daysAgo(20 + ((i * 9) % 150)),
    recoveryCodes: codes(i),
    flags: {
      failedPayment: i % 6 === 2,
      incompleteProfile: i % 8 === 3,
      flagged: i % 11 === 5,
      cancelled: i % 15 === 7,
    },
  };
});

const SPACE_NAMES = ["Wealth Building", "Women in Tech", "Leadership Circle", "Career & Growth", "Wellness Circle"];

/** Deterministic per-member detail, so a refresh shows the same history. */
export function buildDetail(m: Member, index: number): MemberDetail {
  const activity: MemberActivity[] = [
    { id: "a1", kind: "post", title: "Posted in #general", detail: "Left a thoughtful comment on work-life balance", at: minutesAgo(10) },
    { id: "a2", kind: "event", title: "Attended Women in Tech Summit", detail: "Joined via Zoom. Watched full 2hr session.", at: minutesAgo(40) },
    { id: "a3", kind: "comment", title: "Commented in #money-talk", detail: "Shared perspective on investing strategies", at: daysAgo(1) },
    { id: "a4", kind: "photos", title: "Posted 3 pictures", detail: "Behind the scenes at the Lagos meetup", at: daysAgo(1.1), photos: ["/images/signin-image-11.jpg", "/images/signin-image-9.jpg", "/images/signin-image-8.jpg"] },
    { id: "a5", kind: "rsvp", title: "RSVP'd to Founders Retreat", detail: "Marked as attending · Inner Circle event", at: daysAgo(1.3) },
    { id: "a6", kind: "space", title: "Joined a Space", detail: "Leadership Circle", at: daysAgo(4) },
    { id: "a7", kind: "lesson", title: "Completed a Lesson", detail: "Negotiating your value", at: daysAgo(9) },
    { id: "a8", kind: "joined", title: "Joined DANG community", detail: "Signed up via organic referral", at: m.joinedAt },
  ];
  const plan = PLANS[m.plan];
  const history: MembershipRecord[] = [
    { id: "h1", plan: plan.name, description: m.plan === "leader" ? "Upgraded from DANG Boss" : `${plan.interval === "year" ? "Yearly" : "Monthly"} membership`, period: daysAgo(36), status: "current" },
    { id: "h2", plan: "DANG Boss", description: "Monthly membership", period: daysAgo(66), status: "completed" },
    { id: "h3", plan: "Trial", description: "14 day free trial", period: m.joinedAt, status: "completed" },
  ];
  const payments: Payment[] = plan.price
    ? Array.from({ length: 14 }, (_, i) => ({
        id: `p${i}`,
        type: plan.name,
        invoice: `DNG-2026-${String(91284 - i * 50 - index).padStart(6, "0")}`,
        date: daysAgo(i * 30 + 6),
        amount: plan.interval === "year" ? Math.round(plan.price / 12) : plan.price,
        status: m.flags.failedPayment && i === 0 ? "failed" : "paid",
      }))
    : [];
  const sessions: Session[] = [
    { id: "s1", device: "Chrome on macOS", location: "Lagos, Nigeria", lastSeen: minutesAgo(0), current: true },
    { id: "s2", device: "DANG iOS App", location: "Lagos, Nigeria", lastSeen: minutesAgo(120), current: false },
    { id: "s3", device: "Safari on iPhone", location: "Abuja, Nigeria", lastSeen: minutesAgo(125), current: false },
  ];
  const spaces: MemberSpace[] = Array.from({ length: m.communities }, (_, i) => ({
    id: `space-${i + 1}`,
    name: SPACE_NAMES[(i + index) % SPACE_NAMES.length] ?? "Wealth Building",
    role: i === 0 && m.plan === "leader" ? "moderator" : "member",
    joinedAt: daysAgo(10 + i * 21),
    posts: 3 + ((i + index) * 5) % 30,
  }));
  const businesses: BusinessProfile[] =
    m.plan === "free"
      ? []
      : [
          { id: "b1", business: `${m.name.split(" ")[1] ?? "DANG"} Skins`, role: "Founder & CEO", tagline: "Clean beauty for African skin", tags: ["Beauty", "Skincare"], location: m.location },
          { id: "b2", business: `${m.name.split(" ")[0]} Studio`, role: "Creative Director", tagline: "Brand photography for founders", tags: ["Media", "Branding"], location: m.location },
        ];
  const start = new Date(Date.now() - 6 * DAY);
  return {
    ...m,
    activity,
    membershipHistory: history,
    payments,
    sessions,
    spaces,
    businesses,
    currentPeriod: { start: start.toISOString(), end: new Date(start.getTime() + (plan.interval === "year" ? 365 : 30) * DAY).toISOString() },
    startedAt: daysAgo(86),
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const GROWTH_VALUES = [48, 38, 51, 34, 75, 83, 75, 87, 87, 91, 27, 91];

/** Monthly growth score, 0–100. */
export const GROWTH = MONTHS.map((label, i) => ({ label, value: GROWTH_VALUES[i] ?? 0 }));
