import type {
  ActiveSpace,
  Activity,
  DashboardMember,
  DashboardOverview,
  GrowthPoint,
  MemberPlan,
} from "../types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function series(total: number[], active: number[], signups: number[]): GrowthPoint[] {
  return MONTHS.map((label, i) => ({
    label,
    total: total[i] ?? 0,
    active: active[i] ?? 0,
    signups: signups[i] ?? 0,
  }));
}

const minutesAgo = (m: number): string => new Date(Date.now() - m * 60_000).toISOString();

const AVATARS = [
  "/images/signin-image-12.jpg",
  "/images/signin-image-13.jpg",
  "/images/signin-image-3.png",
  "/images/signin-image-6.png",
  "/images/signin-image-14.png",
];

const activities: Activity[] = [
  { id: "a1", kind: "course", title: "New Syllabus Instructions", area: "Courses", createdAt: minutesAgo(15) },
  { id: "a2", kind: "discussion", title: "12 new replies added to a discussion in Wealth Building", area: "Spaces", createdAt: minutesAgo(15) },
  { id: "a3", kind: "members", title: "24 members joined Wealth Building this session", area: "Spaces", createdAt: minutesAgo(15) },
  { id: "a4", kind: "course", title: "Maya Patel completed the Investing 101 course", area: "Courses", createdAt: minutesAgo(15) },
  { id: "a5", kind: "event", title: "Live Event Created Successfully", area: "Events", createdAt: minutesAgo(15) },
  { id: "a6", kind: "course", title: "Maya Patel completed the Investing 101 course", area: "Courses", createdAt: minutesAgo(15) },
];

const spaces: ActiveSpace[] = [
  { id: "s1", name: "Career & Growth", members: 1800, activity: 80, coverUrl: "/images/signin-image-11.jpg", recentAvatars: AVATARS.slice(0, 3) },
  { id: "s2", name: "Wealth Building", members: 1240, activity: 54, coverUrl: "/images/signin-image-9.jpg", recentAvatars: AVATARS.slice(1, 4) },
  { id: "s3", name: "Wellness Circle", members: 960, activity: 76, coverUrl: "/images/signin-image-17.jpg", recentAvatars: AVATARS.slice(2, 5) },
  { id: "s4", name: "Tech & Innovation", members: 720, activity: 36, coverUrl: "/images/signin-image-8.jpg", recentAvatars: AVATARS.slice(0, 3) },
  { id: "s5", name: "Founders Lounge", members: 540, activity: 88, coverUrl: "/images/signin-image-5.png", recentAvatars: AVATARS.slice(1, 4) },
];

export const overviewMock: DashboardOverview = {
  kpis: [
    { id: "total-members", label: "Total Members", value: 3132, changePercent: 20, tone: "blue", trend: [8, 9, 8, 10, 9, 11, 12, 11, 13, 15, 18, 22] },
    { id: "active-members", label: "Active Members", value: 1286, changePercent: 20, tone: "orange", trend: [10, 9, 11, 10, 12, 11, 9, 12, 10, 13, 15, 17] },
    { id: "engagement", label: "Community Engagement", value: 842, changePercent: 20, tone: "purple", trend: [6, 9, 7, 12, 8, 13, 9, 11, 14, 10, 12, 11] },
    { id: "revenue", label: "Subscription Revenue", value: 4_800_000, changePercent: 20, tone: "pink", trend: [9, 14, 8, 13, 10, 15, 9, 12, 16, 11, 13, 19] },
  ],
  attention: [
    { id: "anonymous-posts", count: 12, label: "Anonymous posts", caption: "Awaiting Response", href: "/community/moderation" },
    { id: "reported-content", count: 4, label: "Reported Content", caption: "Require attention", href: "/community/moderation" },
    { id: "expiring-subscriptions", count: 18, label: "Expiring Subscriptions", caption: "Require attention", href: "/payments" },
  ],
  growth: {
    overview: series(
      [420, 320, 340, 400, 340, 400, 340, 250, 330, 240, 320, 470],
      [20, 60, 90, 110, 130, 150, 175, 190, 205, 225, 260, 330],
      [70, 110, 140, 160, 180, 185, 200, 210, 220, 240, 280, 300]
    ),
    revenue: series(
      [310, 280, 360, 330, 390, 420, 380, 410, 450, 430, 470, 520],
      [120, 130, 150, 160, 170, 190, 200, 210, 230, 240, 260, 290],
      [40, 60, 55, 70, 80, 75, 90, 95, 110, 105, 120, 140]
    ),
    engagements: series(
      [200, 260, 240, 300, 280, 340, 320, 360, 350, 390, 410, 460],
      [90, 120, 130, 160, 170, 190, 200, 230, 240, 260, 280, 310],
      [50, 70, 60, 90, 100, 110, 105, 130, 140, 150, 170, 190]
    ),
    content: series(
      [120, 140, 160, 150, 180, 210, 190, 220, 240, 230, 260, 300],
      [60, 70, 80, 85, 95, 110, 105, 120, 130, 140, 150, 170],
      [20, 30, 35, 40, 45, 55, 50, 60, 70, 75, 80, 95]
    ),
  },
  events: [
    { id: "e1", title: "Brand Building Masterclass", startsAt: "2026-10-22T17:30:00.000Z", hosts: [{ name: "Amara Johnson", avatarUrl: AVATARS[0] }, { name: "Zara Obi", avatarUrl: AVATARS[1] }] },
    { id: "e2", title: "Wellness Circle Hangout", startsAt: "2026-10-24T15:10:00.000Z", hosts: [{ name: "Bisola Aileyeso", avatarUrl: AVATARS[2] }, { name: "Anna Badmus", avatarUrl: AVATARS[3] }] },
    { id: "e3", title: "Tech & Innovation Panel", startsAt: "2026-10-29T09:00:00.000Z", hosts: [{ name: "Aisha Lawal", avatarUrl: AVATARS[4] }, { name: "Maya Patel", avatarUrl: AVATARS[0] }] },
    { id: "e4", title: "Founders Fireside Chat", startsAt: "2026-11-05T18:00:00.000Z", hosts: [{ name: "Ada Eze", avatarUrl: AVATARS[1] }] },
  ],
  activities,
  spaces,
};

const FIRST = ["Amara", "Olayinka", "Bisola", "Anna", "Aisha", "Maya", "Zara", "Ngozi", "Temi", "Chioma", "Funke", "Ada"];
const LAST = ["Johnson", "Ademola", "Aileyeso", "Badmus", "Lawal", "Patel", "Obi", "Okafor", "Bello", "Eze", "Adeyemi", "Nwosu"];
const PLANS: MemberPlan[] = ["Growth", "Essential", "Inner Circle"];

export const memberStore: DashboardMember[] = Array.from({ length: 96 }, (_, i) => {
  const first = FIRST[i % FIRST.length] ?? "Member";
  const last = LAST[(i * 5) % LAST.length] ?? "";
  return {
    id: `m${i + 1}`,
    memberId: `MEM-${String(1847 + i * 3).padStart(6, "0")}`,
    name: `${first} ${last}`,
    handle: `@${first.toLowerCase()}${i > 11 ? i : ""}`,
    avatarUrl: i % 3 === 2 ? undefined : AVATARS[i % AVATARS.length],
    joinedAt: new Date(Date.UTC(2026, 9 - (i % 10), 1 + (i % 27))).toISOString(),
    engagement: (i * 37 + 34) % 100,
    lastActiveAt: minutesAgo((i * 97) % 4000),
    plan: PLANS[i % PLANS.length] ?? "Essential",
    status: i % 7 === 6 ? "inactive" : "active",
  };
});
