import type { Attendee, DangEvent, EventFormat, EventKind, EventStatus, Person } from "../types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const COVERS = [
  "/images/event-speaker.jpg",
  "/images/course-cover.png",
  "/images/signin-image-11.jpg",
  "/images/signin-image-9.jpg",
  "/images/signin-image-17.jpg",
  "/images/signin-image-5.png",
];

export const HOST: Person = { id: "h1", name: "Ifedayo", username: "ifedayo", avatarUrl: "/images/signin-image-13.jpg" };

/** Start of today (local) + `days` days + `hour` hours, so the mock always straddles "now". */
function at(days: number, hour: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() + days * DAY + hour * HOUR).toISOString();
}

interface Seed {
  title: string;
  category: string;
  kind: EventKind;
  format: EventFormat;
  day: number;
  hour: number;
  hours?: number;
  status: EventStatus;
  price?: number;
  registrations?: number;
  capacity?: number;
  venue?: string;
  description?: string;
  cover?: boolean;
}

const SEEDS: Seed[] = [
  { title: "Career Conversations: Building Your Personal Brand", category: "Branding", kind: "panel", format: "virtual", day: 0, hour: new Date().getHours(), hours: 2, status: "live", registrations: 147, capacity: 200 },
  { title: "Inner Circle Meet", category: "Community", kind: "community", format: "virtual", day: 0, hour: new Date().getHours(), hours: 1.5, status: "live", registrations: 64, capacity: 80 },
  { title: "DANG x Founders Meetup", category: "Networking", kind: "meetup", format: "in-person", day: 3, hour: 12, hours: 3, status: "published", price: 15000, registrations: 120, capacity: 200, venue: "Eko Hotel, Victoria Island" },
  { title: "Wellness Sunday Circle", category: "Health & Mindset", kind: "social", format: "virtual", day: 7, hour: 12, hours: 3, status: "published", registrations: 120, capacity: 200 },
  { title: "Women in Tech Panel", category: "Career & Growth", kind: "panel", format: "hybrid", day: 10, hour: 14, hours: 2, status: "published", price: 5000, registrations: 88, capacity: 150, venue: "Landmark Centre, Lagos" },
  { title: "Women in Finance Leadership Summit", category: "Finance", kind: "panel", format: "in-person", day: 13, hour: 14, hours: 4, status: "published", price: 25000, registrations: 195, capacity: 200, venue: "Lagos" },
  { title: "Mindful Leadership", category: "Leadership", kind: "workshop", format: "virtual", day: 18, hour: 10, hours: 2, status: "draft", registrations: 0, capacity: 100 },
  { title: "Investing Basics for Women", category: "Money & Wealth", kind: "workshop", format: "virtual", day: 21, hour: 18, hours: 2, status: "draft", price: 5000, registrations: 0, capacity: 120, cover: false },
  { title: "Finance Workshop: Investing 101", category: "Finance", kind: "workshop", format: "in-person", day: 24, hour: 7, hours: 16, status: "draft", price: 5000, registrations: 0, capacity: 60, venue: "Eko-hotel", cover: false },
  { title: "Productivity Masterclass", category: "Career & Growth", kind: "masterclass", format: "virtual", day: 28, hour: 11, hours: 2, status: "draft", registrations: 0, capacity: 300, description: "" },
  { title: "Community Brunch", category: "Social", kind: "social", format: "in-person", day: -2, hour: 11, hours: 3, status: "ended", price: 10000, registrations: 50, capacity: 50, venue: "The Place, Lekki" },
  { title: "Faith & Finance", category: "Money & Mindset", kind: "panel", format: "virtual", day: -5, hour: 17, hours: 2, status: "ended", registrations: 140, capacity: 200 },
  { title: "Financial Freedom Workshop", category: "Money & Wealth", kind: "workshop", format: "virtual", day: -9, hour: 12, hours: 3, status: "ended", price: 7500, registrations: 180, capacity: 200 },
  { title: "Tech & Innovation Panel", category: "Career & Growth", kind: "panel", format: "virtual", day: -12, hour: 10, hours: 2, status: "ended", registrations: 96, capacity: 120 },
  { title: "DANG Community Mixer", category: "Community", kind: "social", format: "in-person", day: -16, hour: 18, hours: 3, status: "ended", price: 5000, registrations: 75, capacity: 80, venue: "Ikoyi Club" },
  { title: "Ask Me Anything: Funding", category: "Leadership", kind: "panel", format: "virtual", day: -20, hour: 16, hours: 1, status: "ended", registrations: 210, capacity: 300 },
  { title: "Leadership Circle Live", category: "Leadership", kind: "community", format: "virtual", day: -25, hour: 10, hours: 2, status: "ended", registrations: 66, capacity: 100 },
];

const DEFAULT_DESCRIPTION =
  "<p>An evening of honest conversations, practical takeaways and new connections with women building across Africa.</p>";

export const eventStore: DangEvent[] = SEEDS.map((s, i) => {
  const startsAt = at(s.day, s.status === "live" ? s.hour - 0.3 : s.hour);
  const ended = s.status === "ended";
  const registrations = s.registrations ?? 0;
  return {
    id: `e${i + 1}`,
    title: s.title,
    category: s.category,
    kind: s.kind,
    format: s.format,
    description: s.description ?? DEFAULT_DESCRIPTION,
    venue: s.venue ?? (s.format === "virtual" ? "https://live.dang.com/" + (i + 1) : ""),
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + (s.hours ?? 2) * HOUR).toISOString(),
    timezone: "Africa/Lagos",
    registration: "open",
    visibility: "members",
    capacity: s.capacity ?? 100,
    registrations,
    ...(ended ? { attended: Math.round(registrations * (0.55 + (i % 4) * 0.1)), replayViews: 60 + i * 13 } : {}),
    price: s.price ?? 0,
    ...(s.cover === false ? {} : { coverUrl: COVERS[i % COVERS.length] }),
    host: HOST,
    cohosts: i % 2 ? ["TechHer Collective"] : [],
    speakerDescription: "",
    tags: [s.category],
    notify: true,
    status: s.status,
    ...(s.status === "live" ? { watching: registrations } : {}),
  };
});

/* Two sessions that start shortly after load, so the "starting soon" reminder and the
   dashboard card have something real to show in mock mode. */
{
  const soon = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  const base = eventStore.find((e) => e.status === "published")!;
  eventStore.push(
    { ...base, id: "e-soon-1", title: "Live with Ifedayo: Money Q&A", category: "Finance", kind: "panel", format: "virtual", venue: "https://live.dang.com/soon-1", startsAt: soon(18), endsAt: soon(78), registrations: 164, capacity: 300, price: 0, status: "published" },
    { ...base, id: "e-soon-2", title: "Leaders Breakfast", category: "Leadership", kind: "meetup", format: "in-person", venue: "Eko Hotel, Victoria Island", startsAt: soon(95), endsAt: soon(185), registrations: 40, capacity: 60, status: "published" }
  );
}

const ATTENDEE_NAMES = [
  ["Opeyemi Kadiri", "kadira.m"],
  ["Amina Giwa", "giwa.s"],
  ["Sofia Alakija", "sofia.a"],
  ["Nadia Temitope", "nadia.t"],
  ["Zara Okafor", "zara.o"],
  ["Maryam Williams", "maya.w"],
  ["Kemi Adebayo", "kemiade"],
  ["Halima Sani", "halimas"],
] as const;

const AVATARS = ["/images/signin-image-6.png", "/images/signin-image-12.jpg", "/images/signin-image-14.png", "/images/signin-image-3.png", "/images/signin-image-13.jpg", "/images/signin-image-16.png"];

export function mockAttendees(eventId: string, count: number): Attendee[] {
  const seed = Number(eventId.replace(/\D/g, "")) || 1;
  return Array.from({ length: Math.min(count, 60) }, (_, i) => {
    const [name, username] = ATTENDEE_NAMES[(i + seed) % ATTENDEE_NAMES.length] ?? ATTENDEE_NAMES[0];
    return {
      id: `${eventId}-a${i}`,
      name,
      username: i < ATTENDEE_NAMES.length ? username : `${username}${i}`,
      avatarUrl: AVATARS[(i + seed) % AVATARS.length],
      online: (i + seed) % 3 !== 0,
      status: "going",
    };
  });
}
