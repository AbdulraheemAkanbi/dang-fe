import { memberStore } from "@/features/members/data/mock";
import type { PlanId } from "@/features/members/types";
import type { Business, BusinessStatus, Owner, Service, Verification } from "../types";

const DAY = 86_400_000;
const NOW = Date.now();
const daysAgo = (d: number, hours = 0) => new Date(NOW - d * DAY - hours * 3_600_000).toISOString();
const on = (iso: string) => `${iso}T10:00:00.000Z`;

/** Small deterministic PRNG so the generated rows are stable across reloads. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261101);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

export const INDUSTRIES = ["Beauty", "Design", "Fashion", "Food", "Wellness", "Legal", "Interiors", "Travel", "Events", "Finance"] as const;
export const CITY_GROUPS: ReadonlyArray<{ group: string; country: string; cities: string[] }> = [
  { group: "Nigeria", country: "Nigeria", cities: ["Lagos", "Abuja", "Port Harcourt", "Kano"] },
  { group: "Diaspora", country: "", cities: ["London", "Houston"] },
];
const COUNTRY: Record<string, string> = { London: "United Kingdom", Houston: "United States" };
export const countryOf = (city: string) => COUNTRY[city] ?? "Nigeria";

export const TILE_COLORS = ["#e2683c", "#6660e0", "#e07b10", "#1f9d83", "#2f6fe0", "#d6479b", "#8a3fe0", "#1fae5b", "#c2410c", "#dc2626"];

const AV = (n: number) => `/images/signin-image-${n}.${[8, 9, 11, 12, 13, 17, 18].includes(n) ? "jpg" : "png"}`;

function owner(name: string, avatar: number, plan: PlanId = "boss", since = "2026-07-04"): Owner {
  const m = memberStore.find((x) => x.name === name);
  return { name, avatarUrl: m?.avatarUrl ?? AV(avatar), plan: m?.plan ?? plan, since: on(since), memberId: m?.id, otherBusinesses: 0, moderation: "clean" };
}

interface Seed {
  name: string;
  industry: string;
  city: string;
  services: string[];
  owner: Owner;
  added: string;
  status: BusinessStatus;
  description?: string;
  verification?: Verification;
  color?: string;
}

let seq = 0;
function make(s: Seed): Business {
  seq += 1;
  const handle = s.name.toLowerCase().replace(/[^a-z]/g, "");
  return {
    id: `biz-${seq}`,
    name: s.name,
    color: s.color ?? TILE_COLORS[seq % TILE_COLORS.length]!,
    industry: s.industry,
    city: s.city,
    country: countryOf(s.city),
    services: s.services,
    description: s.description ?? `${s.services.join(" and ")} from ${s.city}, run by a DANG member.`,
    owner: s.owner,
    addedAt: s.added,
    status: s.status,
    verification: s.verification,
    website: `${handle}.ng`,
    instagram: `@${handle}`,
    phone: `+234 80${3 + (seq % 6)} ${String(100 + ((seq * 37) % 900))} ${String(1000 + ((seq * 7919) % 9000))}`,
    cac: `RC ${1_800_000 + ((seq * 48_271) % 99_999)}`,
    cacChecked: true,
    proofFile: "utility-bill.pdf",
    proofUploadedAt: s.verification?.submittedAt ?? s.added,
    ownerMatches: true,
    views: s.status === "verified" ? 40 + Math.floor(rand() * 120) : 0,
  };
}

const pending = (days: number, checking = "First submission"): Verification => ({ state: "pending", checking, submittedAt: daysAgo(days, 3) });
const changes = (days: number, checking: string, note: string): Verification => ({ state: "changes", checking, submittedAt: daysAgo(days + 2), closedAt: daysAgo(days), note });
const rejected = (date: string, checking: string, note: string): Verification => ({ state: "rejected", checking, submittedAt: on(date), closedAt: on(date), note });

const DESIGNED: Seed[] = [
  { name: "Amara Skins", industry: "Beauty", city: "Lagos", services: ["Skincare", "Facials"], owner: owner("Amara Johnson", 13), added: on("2026-10-12"), status: "verified", color: "#e2683c" },
  { name: "Oyin Studio", industry: "Design", city: "Abuja", services: ["Branding", "Web design"], owner: owner("Chidinma Okafor", 11), added: on("2026-10-09"), status: "verified", color: "#6660e0" },
  { name: "The Lagos Bakehouse", industry: "Food", city: "Lagos", services: ["Cakes", "Catering"], owner: owner("Temi Adeyemi", 12), added: on("2026-10-04"), status: "verified", color: "#e07b10" },
  {
    name: "Zainab Interiors",
    industry: "Interiors",
    city: "Port Harcourt",
    services: ["Styling", "Sourcing"],
    owner: owner("Zainab Bello", 3, "boss", "2026-07-02"),
    added: on("2026-09-28"),
    status: "unverified",
    description: "Interiors styled and sourced for Nigerian homes.",
    verification: pending(2),
    color: "#1f9d83",
  },
  { name: "Funke Legal", industry: "Legal", city: "Lagos", services: ["Contracts", "Advisory"], owner: owner("Funke Alabi", 5), added: on("2026-09-21"), status: "unverified", verification: pending(3), color: "#2f6fe0" },
  { name: "Nkechi Wellness", industry: "Wellness", city: "London", services: ["Coaching", "Retreats"], owner: owner("Nkechi Eze", 18), added: on("2026-09-14"), status: "verified", color: "#d6479b" },
  { name: "Simi Textiles", industry: "Fashion", city: "Lagos", services: ["Fabric", "Tailoring"], owner: owner("Simi Balogun", 14), added: on("2026-09-02"), status: "unverified", verification: pending(4, "Changed the business name"), color: "#8a3fe0" },
  { name: "Aisha Travel Co", industry: "Travel", city: "Abuja", services: ["Tours", "Visas"], owner: owner("Aisha Aminu", 16), added: on("2026-08-18"), status: "archived", color: "#1fae5b" },
  { name: "Bola Photography", industry: "Design", city: "Lagos", services: ["Photography"], owner: owner("Bola Ige", 7), added: on("2026-10-20"), status: "unverified", verification: pending(5), color: "#c2700f" },
  { name: "Ify Accounting", industry: "Finance", city: "Abuja", services: ["Bookkeeping", "Tax filing"], owner: owner("Ifeoma Nwosu", 15), added: on("2026-06-11"), status: "unverified", verification: pending(6, "Added a second location"), color: "#6660e0" },
  { name: "Kemi Lashes", industry: "Beauty", city: "Lagos", services: ["Lashes and brows"], owner: owner("Kemi Lawson", 6), added: on("2026-10-27"), status: "unverified", verification: pending(1), color: "#d6479b" },
  { name: "Ada Meals", industry: "Food", city: "Houston", services: ["Meal prep"], owner: owner("Ada Obi", 4), added: on("2026-10-28"), status: "unverified", verification: pending(1, "First submission"), color: "#e07b10" },
  { name: "Yetunde Fitness", industry: "Wellness", city: "London", services: ["Fitness training"], owner: owner("Yetunde Smith", 10), added: on("2026-10-15"), status: "unverified", verification: pending(3, "Changed the services"), color: "#1fae5b" },
  { name: "Halima Couture", industry: "Fashion", city: "Kano", services: ["Bridal styling"], owner: owner("Halima Sule", 15), added: on("2026-10-01"), status: "unverified", verification: pending(8), color: "#8a3fe0" },
  { name: "Rita Catering", industry: "Food", city: "Lagos", services: ["Catering", "Small chops"], owner: owner("Rita Eze", 4), added: on("2026-10-10"), status: "unverified", verification: changes(4, "Logo is a screenshot, asked for the original", "Your logo is a screenshot. Please upload the original file."), color: "#e2683c" },
  { name: "Maryam Crafts", industry: "Design", city: "Kano", services: ["Printing"], owner: owner("Maryam Bala", 5), added: on("2026-10-05"), status: "unverified", verification: changes(6, "Could not read the CAC number", "We could not read the CAC number on the certificate. Upload a clearer copy."), color: "#c2410c" },
  { name: "Tolu Tutors", industry: "Events", city: "Abuja", services: ["Tutoring"], owner: owner("Tolu Ade", 9), added: on("2026-09-30"), status: "unverified", verification: changes(8, "Services did not match the description", "The services you picked do not match the description. Pick the ones you offer."), color: "#1fae5b" },
  { name: "Quick Cash NG", industry: "Finance", city: "Lagos", services: ["Loans"], owner: owner("Blessing Udo", 8, "free"), added: on("2026-10-12"), status: "rejected", verification: rejected("2026-10-12", "First submission", "Lending, not allowed in the directory"), color: "#dc2626" },
  { name: "Signals Group", industry: "Finance", city: "Lagos", services: ["Trading signals"], owner: owner("Grace Obi", 9, "baby"), added: on("2026-10-08"), status: "rejected", verification: rejected("2026-10-08", "First submission", "Investment signals, same owner as a banned account"), color: "#dc2626" },
  { name: "Herbal Cure Co", industry: "Wellness", city: "Abuja", services: ["Herbal remedies"], owner: owner("Hauwa Sani", 16, "baby"), added: on("2026-10-02"), status: "rejected", verification: rejected("2026-10-02", "First submission", "Medical claims we cannot stand behind"), color: "#dc2626" },
  { name: "Glow by Bisi", industry: "Beauty", city: "Lagos", services: ["Skincare"], owner: owner("Bisi Ola", 4, "baby"), added: on("2026-09-26"), status: "rejected", verification: rejected("2026-09-26", "First submission", "Duplicate of a business already listed"), color: "#dc2626" },
  { name: "Grace Events", industry: "Events", city: "Lagos", services: ["Planning", "Decor"], owner: owner("Grace Obi", 9), added: on("2026-10-09"), status: "archived", color: "#c2700f" },
  { name: "Hauwa Hair", industry: "Beauty", city: "Kano", services: ["Braiding", "Wigs"], owner: owner("Hauwa Sani", 16), added: on("2026-10-04"), status: "archived", color: "#dc2626" },
];

/* Generated profiles so the counts and filters have something to work with. */
const FIRST = ["Tobi", "Lola", "Dami", "Joy", "Seun", "Bimpe", "Ronke", "Ngozi", "Femi", "Kike", "Uche", "Sade", "Ebun", "Ife", "Wura", "Toyin", "Nneka", "Yemi", "Chika", "Bukky"];
const LAST = ["Ojo", "Hassan", "Kola", "Mba", "Ige", "Okon", "Bello", "Adeoye", "Nwosu", "Abiola", "Eze", "Okafor"];
const SUFFIX: Record<string, string[]> = {
  Beauty: ["Glow", "Beauty Bar", "Skin Lab", "Hair Studio", "Nails"],
  Design: ["Studio", "Creative", "Prints", "Design Co"],
  Fashion: ["Couture", "Fabrics", "Styles", "Atelier"],
  Food: ["Kitchen", "Bakes", "Catering", "Treats"],
  Wellness: ["Wellness", "Fitness", "Yoga", "Therapy"],
  Legal: ["Legal", "& Partners", "Law"],
  Interiors: ["Interiors", "Homes"],
  Travel: ["Travel", "Tours"],
  Events: ["Events", "Occasions"],
  Finance: ["Accounting", "Books"],
};
const SERVICES_BY: Record<string, string[]> = {
  Beauty: ["Skincare", "Facials", "Braiding", "Wigs", "Nails", "Lashes"],
  Design: ["Branding", "Web design", "Photography", "Printing"],
  Fashion: ["Tailoring", "Fabric", "Ready to wear"],
  Food: ["Cakes", "Catering", "Small chops", "Meal prep"],
  Wellness: ["Coaching", "Retreats", "Fitness training"],
  Legal: ["Contracts", "Advisory", "Company registration"],
  Interiors: ["Styling", "Sourcing", "Furniture"],
  Travel: ["Tours", "Visas", "Flights"],
  Events: ["Planning", "Decor", "MC and hosting"],
  Finance: ["Bookkeeping", "Tax filing"],
};
const INDUSTRY_WEIGHTS: Array<[string, number]> = [["Beauty", 28], ["Design", 19], ["Fashion", 17], ["Food", 14], ["Wellness", 12], ["Legal", 5], ["Interiors", 6], ["Travel", 4], ["Events", 3], ["Finance", 2]];
const CITY_WEIGHTS: Array<[string, number]> = [["Lagos", 70], ["Abuja", 18], ["Port Harcourt", 8], ["Kano", 3], ["London", 11], ["Houston", 5]];
const weighted = (ws: Array<[string, number]>) => {
  const total = ws.reduce((n, [, w]) => n + w, 0);
  let r = rand() * total;
  for (const [k, w] of ws) if ((r -= w) <= 0) return k;
  return ws[0]![0];
};

const counts = { verified: 4, unverified: 12, archived: 3 };
const TARGET = { verified: 94, unverified: 25, archived: 9 };
const generated: Seed[] = [];
let n = 0;
while (counts.verified < TARGET.verified || counts.unverified < TARGET.unverified || counts.archived < TARGET.archived) {
  const status: BusinessStatus = counts.verified < TARGET.verified ? (n % 9 === 4 && counts.unverified < TARGET.unverified ? "unverified" : n % 13 === 7 && counts.archived < TARGET.archived ? "archived" : "verified") : counts.unverified < TARGET.unverified ? "unverified" : "archived";
  counts[status as keyof typeof counts] += 1;
  const industry = weighted(INDUSTRY_WEIGHTS);
  const first = FIRST[n % FIRST.length]!;
  const svc = SERVICES_BY[industry]!;
  const a = pick(svc);
  const b = pick(svc.filter((x) => x !== a));
  generated.push({
    name: `${first} ${pick(SUFFIX[industry]!)}`,
    industry,
    city: weighted(CITY_WEIGHTS),
    services: b ? [a, b] : [a],
    owner: owner(`${first} ${LAST[(n * 7) % LAST.length]}`, [4, 5, 6, 7, 10, 14, 15, 16][n % 8]!, (["baby", "boss", "leader"] as const)[n % 3]),
    added: daysAgo(30 + n * 2 + Math.floor(rand() * 2)),
    status,
  });
  n += 1;
}

export const businessStore: Business[] = [...DESIGNED, ...generated].map(make);
// Owners with more than one profile.
for (const b of businessStore) b.owner.otherBusinesses = businessStore.filter((x) => x !== b && x.owner.name === b.owner.name).length;
const blessing = businessStore.find((b) => b.name === "Signals Group");
if (blessing) blessing.owner.moderation = "warned";

/** Reasons in the decision dialogs. */
export const CHANGES_REASONS = [
  "Something does not match the registration",
  "A document is unreadable",
  "The logo cannot be used",
  "Services do not match the description",
  "Something else",
];
export const REJECT_REASONS = [
  "The business type is not allowed in the directory",
  "The registration could not be verified",
  "Duplicate of a business already listed",
  "Same owner as a banned account",
  "Something else",
];

/* ---------------- Services ---------------- */

const OFFICIAL: Array<[string, string, number]> = [
  ["Branding and identity", "Design", 14], ["Web design", "Design", 22], ["Skincare", "Beauty", 31], ["Braiding and wigs", "Beauty", 18],
  ["Cakes and baking", "Food", 12], ["Catering", "Food", 9], ["Contracts and advisory", "Legal", 6], ["Interior styling", "Interiors", 7],
  ["Photography", "Design", 8], ["Printing", "Design", 5], ["Illustration", "Design", 3], ["Facials", "Beauty", 11], ["Lashes and brows", "Beauty", 7],
  ["Nails", "Beauty", 6], ["Hair styling", "Beauty", 9], ["Small chops", "Food", 6], ["Meal prep", "Food", 4], ["Company registration", "Legal", 3],
  ["Tax filing", "Finance", 3], ["Bookkeeping", "Finance", 4], ["Sourcing", "Interiors", 5], ["Furniture", "Interiors", 2], ["Tailoring", "Fashion", 10],
  ["Fabric", "Fashion", 6], ["Bridal styling", "Fashion", 4], ["Ready to wear", "Fashion", 5], ["Coaching", "Wellness", 8], ["Retreats", "Wellness", 3],
  ["Fitness training", "Wellness", 5], ["Therapy", "Wellness", 2], ["Tours", "Travel", 4], ["Visas", "Travel", 3], ["Flight booking", "Travel", 2],
  ["Event planning", "Events", 4], ["Decor", "Events", 3], ["MC and hosting", "Events", 2], ["Social media management", "Marketing", 6],
  ["Content writing", "Marketing", 4], ["Paid ads", "Marketing", 2], ["Tutoring", "Education", 3], ["Virtual assistance", "Admin", 2], ["Translation", "Admin", 1],
];
const SUGGESTED: Array<[string, string, number]> = [
  ["Bridal makeup", "Beauty", 6], ["Make up", "Beauty", 4], ["Makeup artistry", "Beauty", 3], ["Social media mgmt", "Marketing", 5],
  ["Content creation", "Marketing", 4], ["Virtual assistant", "Admin", 3], ["Thrift and vintage", "Fashion", 2],
];

export const SERVICE_CATEGORIES = [...new Set([...OFFICIAL, ...SUGGESTED].map(([, c]) => c))].sort();

export const serviceStore: Service[] = [
  ...OFFICIAL.map(([name, category, uses], i): Service => ({ id: `svc-${i + 1}`, name, category, uses, status: "official" })),
  ...SUGGESTED.map(([name, category, uses], i): Service => ({ id: `svc-s${i + 1}`, name, category, uses, status: "suggested" })),
];
