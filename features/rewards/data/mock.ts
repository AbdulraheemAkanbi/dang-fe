import type { Badge, Challenge, PointAction, StreakMilestone } from "../types";

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const ACTION_SEEDS: Pick<PointAction, "name" | "description" | "category" | "points" | "frequency">[] = [
  { name: "Daily Check-In", description: "Check into the app daily", category: "community", points: 10, frequency: "per-day" },
  { name: "Create a Post", description: "Share a post in any space", category: "community", points: 15, frequency: "per-action" },
  { name: "Attend an Event", description: "Join a live or in-person event", category: "events", points: 25, frequency: "per-action" },
  { name: "Comment on a Post", description: "Leave a thoughtful comment", category: "community", points: 5, frequency: "per-action" },
  { name: "RSVP to an Event", description: "RSVP to any upcoming event", category: "events", points: 2, frequency: "per-action" },
  { name: "Complete a Lesson", description: "Finish a Learning Hub lesson", category: "learning", points: 20, frequency: "per-action" },
  { name: "Weekly Streak Bonus", description: "Check in 7 days in a row", category: "community", points: 50, frequency: "per-week" },
  { name: "Invite a Friend", description: "A friend you invited joins DANG", category: "community", points: 100, frequency: "per-action" },
  { name: "Host a Live Room", description: "Host a live room in a space", category: "events", points: 40, frequency: "per-action" },
  { name: "Join a Challenge", description: "Sign up for any challenge", category: "challenges", points: 10, frequency: "per-action" },
  { name: "Complete Profile", description: "Fill in every profile field", category: "community", points: 30, frequency: "once" },
  { name: "Share a Win", description: "Post in #wins", category: "community", points: 8, frequency: "per-day" },
];

export const actionStore: PointAction[] = ACTION_SEEDS.map((a, i) => ({
  ...a,
  id: `act${i + 1}`,
  active: i % 7 !== 6,
  excludeSpam: true,
  requireApproval: i === 7,
  tiers: [],
}));

const COVERS = ["/images/good-bye.png", "/images/course-cover.png", "/images/signin-image-17.jpg", "/images/glow-serum.jpg", "/images/signin-image-11.jpg", "/images/oud-parfum-product.jpg"];

const CHALLENGE_SEEDS: Partial<Challenge>[] = [
  { title: "The Bloom Pledge", subtitle: "Move, reflect, grow", category: "Personal Growth", type: "personal-growth", status: "active", participants: 1240, completion: 68 },
  { title: "30-days Wellness Challenge", subtitle: "Move, reflect, grow", category: "Wellness", type: "virtual", status: "active", participants: 1250, completion: 54 },
  { title: "Read 3 Posts a Week", subtitle: "Learn from the community", category: "Community", type: "virtual", status: "active", participants: 980, completion: 72 },
  { title: "Money Habits Sprint", subtitle: "Save, track, invest", category: "Finance", type: "personal-growth", status: "active", participants: 860, completion: 41 },
  { title: "Founders Meetup Series", subtitle: "Show up, connect, build", category: "Career", type: "in-person", status: "published", participants: 120, completion: 0 },
  { title: "Daily Gratitude", subtitle: "One win a day", category: "Personal Growth", type: "virtual", status: "draft", participants: 0, completion: 0 },
  { title: "Lagos Fitness Walks", subtitle: "Every Saturday, 7am", category: "Wellness", type: "in-person", status: "active", participants: 310, completion: 36 },
  { title: "Learning Hub Marathon", subtitle: "Finish 5 lessons", category: "Learning", type: "virtual", status: "draft", participants: 0, completion: 0 },
  { title: "Inner Circle Mentorship", subtitle: "Weekly check-ins", category: "Career", type: "in-person", status: "published", participants: 48, completion: 0 },
  { title: "Spring Clean Your Finances", subtitle: "Budget in 21 days", category: "Finance", type: "virtual", status: "ended", participants: 1530, completion: 82 },
  { title: "Post-a-Day Week", subtitle: "Seven posts, seven days", category: "Community", type: "virtual", status: "ended", participants: 640, completion: 59 },
];

export const challengeStore: Challenge[] = CHALLENGE_SEEDS.map((s, i) => {
  const ended = s.status === "ended";
  const start = ended ? -60 + i : s.status === "active" ? -6 - i : 4 + i * 3;
  return {
    id: `ch${i + 1}`,
    title: s.title!,
    subtitle: s.subtitle!,
    description: `<p>${s.subtitle}. Complete the daily actions, track your progress and earn points along the way.</p>`,
    category: s.category!,
    type: s.type!,
    coverUrl: COVERS[i % COVERS.length],
    startsAt: at(start),
    endsAt: at(start + 30),
    points: [10, 10, 15, 20, 25, 5, 10, 30, 50, 20, 10][i] ?? 10,
    status: s.status!,
    participants: s.participants!,
    completion: s.completion!,
    allowLateJoiners: true,
    goal: { kind: "actions", target: 10, days: 30 },
    anyOrder: true,
    oncePerDay: true,
    publicProgress: true,
    badgeId: i % 3 === 0 ? "b1" : null,
  };
});

export const badgeStore: Badge[] = [
  { id: "b1", emoji: "🍀", name: "The Explorer", rarity: "common", description: "5 logins before 8am in a week", criteria: "", points: 420, earnedBy: 312, tint: "green" },
  { id: "b2", emoji: "👑", name: "Conversation Queen", rarity: "common", description: "Replies to 50+ posts in a month", criteria: "", points: 420, earnedBy: 312, tint: "pink" },
  { id: "b3", emoji: "💫", name: "Circle Builder", rarity: "legendary", description: "Creates or leads 3 active circles", criteria: "", points: 420, earnedBy: 312, tint: "amber" },
  { id: "b4", emoji: "✍️", name: "Power Poster", rarity: "common", description: "Creates 20+ posts in a month", criteria: "", points: 420, earnedBy: 312, tint: "blue" },
];

export const milestoneStore: StreakMilestone[] = [
  { id: "s1", days: 3, name: "Bronze Streak", emoji: "🌤️", points: 15 },
  { id: "s2", days: 7, name: "Silver Streak", emoji: "🔥", points: 50 },
  { id: "s3", days: 14, name: "Gold Streak", emoji: "💫", points: 100 },
  { id: "s4", days: 30, name: "Diamond Streak", emoji: "💎", points: 250 },
  { id: "s5", days: 90, name: "Legend Streak", emoji: "👑", points: 1000 },
];

export const ENGAGEMENT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((label, i) => {
  const active = [53, 38, 51, 34, 75, 83, 75, 87, 87, 91, 27, 91][i] ?? 50;
  return { label, active, inactive: i === 0 ? 30 : Math.round((100 - active) * 0.15) };
});
