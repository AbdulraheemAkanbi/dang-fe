import type { Channel, HelpCategory, HelpQuestion, Tier } from "../types";

/** Help Centre is still mock; Announcements and Support are live (`services/`). */

const on = (date: string, hh = 10, mm = 0) => new Date(`${date}T${String(hh - 1).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00.000Z`).toISOString();

export const TIER_LABEL: Record<Tier, string> = { baby: "Dang Baby", boss: "Dang Boss", leader: "Dang Leader", inner_circle: "Inner Circle" };
export const CHANNEL_LABEL: Record<Channel, string> = { push: "Push", in_app: "In-app" };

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

