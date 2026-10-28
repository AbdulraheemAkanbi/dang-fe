import type {
  AccessRuleId,
  AuditEvent,
  BillingInterval,
  Customer,
  Plan,
  Provider,
  RevenueSource,
  Subscription,
  SubscriptionStatus,
  Transaction,
  TransactionStatus,
} from "../types";

const DAY = 86_400_000;
const NOW = Date.now();
const iso = (ms: number): string => new Date(ms).toISOString();
const daysAgo = (d: number): string => iso(NOW - d * DAY);
const daysAhead = (d: number): string => iso(NOW + d * DAY);

/** Seeded PRNG so the mock looks the same on every reload. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
const rand = mulberry32(2026);
const pick = <T,>(items: readonly T[]): T =>
  items[Math.floor(rand() * items.length)] ?? (items[0] as T);
const between = (min: number, max: number): number =>
  Math.floor(min + rand() * (max - min + 1));

export const ACCESS_RULES: ReadonlyArray<{
  id: AccessRuleId;
  label: string;
  detail: string;
  /** Locked rules can't be granted from this screen. */
  locked?: boolean;
}> = [
  {
    id: "community",
    label: "Community feed & spaces",
    detail: "General, Finance, Career and Lifestyle spaces",
  },
  {
    id: "live",
    label: "Live sessions & hangouts",
    detail: "Priority RSVP to member events (ticket prices still apply)",
  },
  {
    id: "leaderboard",
    label: "Leaderboard & streaks",
    detail: "Appear on the community leaderboard",
  },
  {
    id: "inner_circle",
    label: "Inner Circle",
    detail: "Requires the Inner Circle access rule. Contact product to change.",
    locked: true,
  },
];

export const PROVIDER_LABEL: Record<Provider, string> = {
  paystack: "Paystack",
  flutterwave: "Flutterwave",
  stripe: "Stripe",
};

export const SOURCE_LABEL: Record<RevenueSource, string> = {
  membership: "Membership",
  course: "Course",
  event: "Event ticket",
};

/* ---------------- People ---------------- */

const NAMES = [
  "Amara Johnson",
  "Chidi Okafor",
  "Funke Adeyemi",
  "Tobi Bello",
  "Ngozi Eze",
  "Ifeoma Obi",
  "Kelechi Nwosu",
  "Bisi Lawal",
  "Emeka Uche",
  "Zainab Musa",
  "Seyi Akande",
  "Aisha Aminu",
  "Tolu Adebayo",
  "Ada Nnamdi",
  "Kemi Ogun",
  "Yemi Alade",
  "Halima Sani",
  "Uche Ibe",
  "Nkechi Okonkwo",
  "Bola Martins",
  "Femi Ojo",
  "Lola Bankole",
  "Dayo Fashola",
  "Chiamaka Eze",
  "Ireti Coker",
  "Mariam Yusuf",
  "Sade Adewale",
  "Ebuka Obi",
  "Rita Dominic",
  "Joke Silva",
] as const;
const DOMAINS = ["gmail.com", "yahoo.com", "outlook.com"] as const;
const EMAIL_OVERRIDES: Record<string, string> = {
  "Amara Johnson": "amara.j@gmail.com",
  "Chidi Okafor": "chidi.okafor@yahoo.com",
  "Funke Adeyemi": "funke.a@gmail.com",
  "Tobi Bello": "tobi@bellostudio.co",
  "Ngozi Eze": "ngozi.eze@outlook.com",
  "Ifeoma Obi": "ifeoma.obi@gmail.com",
  "Kelechi Nwosu": "kelechi.n@gmail.com",
  "Bisi Lawal": "bisi.lawal@gmail.com",
  "Emeka Uche": "emeka.u@outlook.com",
  "Zainab Musa": "zainab.m@gmail.com",
  "Seyi Akande": "seyi.akande@gmail.com",
};

/** Customers 0..N; member ids line up with the Members mock (m1..m64). */
function customer(index: number): Customer {
  const name = NAMES[index % NAMES.length] ?? "Amara Johnson";
  const [first = "member", last = ""] = name.toLowerCase().split(" ");
  const email =
    index < NAMES.length && EMAIL_OVERRIDES[name]
      ? EMAIL_OVERRIDES[name]
      : `${first}.${last}${index >= NAMES.length ? index : ""}@${DOMAINS[index % DOMAINS.length]}`;
  return {
    memberId: `m${(index % 64) + 1}`,
    name,
    email,
  };
}
const CUSTOMER_COUNT = 1400;

/* ---------------- Plans ---------------- */

const audit = (
  kind: AuditEvent["kind"],
  title: string,
  detail: string,
  actor: string,
  at: string,
  id: string
): AuditEvent => ({ id, kind, title, detail, actor, at });

function seedPlan(
  p: Omit<Plan, "audit" | "updatedBy" | "updatedAt"> & {
    updatedAt: string;
    updatedBy: string;
    extraAudit?: AuditEvent[];
  }
): Plan {
  const { extraAudit = [], ...plan } = p;
  return {
    ...plan,
    audit: [
      ...extraAudit,
      ...(plan.status !== "draft"
        ? [
            audit(
              "published",
              "Plan published",
              "Available for new subscriptions",
              "Admin User",
              iso(new Date(plan.createdAt).getTime() + 4 * DAY),
              `${plan.id}-a-pub`
            ),
          ]
        : []),
      audit("created", "Plan created", "Saved as draft", "Admin User", plan.createdAt, `${plan.id}-a-new`),
    ],
  };
}

export const planStore: Plan[] = [
  seedPlan({
    id: "baby",
    name: "DANG Baby",
    description: "Entry membership for new members",
    identifier: "plan_dang_baby_monthly",
    tone: "gold",
    currency: "NGN",
    monthlyPrice: 5_000,
    status: "active",
    access: ["community", "leaderboard"],
    benefits: ["Join every DANG community space", "Monthly community newsletter"],
    createdAt: "2025-01-08T10:00:00.000Z",
    updatedAt: "2026-10-12T09:30:00.000Z",
    updatedBy: "Admin User",
  }),
  seedPlan({
    id: "leader",
    name: "DANG Leader",
    description: "Full community and live sessions",
    identifier: "plan_dang_leader_monthly",
    tone: "brand",
    currency: "NGN",
    monthlyPrice: 8_000,
    status: "active",
    access: ["community", "live", "leaderboard"],
    benefits: [
      "Join every DANG community space",
      "Monthly live Q&A with DANG leaders",
      "Early access to hangout tickets",
    ],
    createdAt: "2025-03-10T14:41:00.000Z",
    updatedAt: "2026-10-02T10:20:00.000Z",
    updatedBy: "Tolu A.",
    extraAudit: [
      audit(
        "price",
        "Price changed ₦7,500 → ₦8,000",
        "Applies to new subscribers. Existing subscribers renew at ₦7,500.",
        "Tolu A.",
        "2026-10-02T10:20:00.000Z",
        "leader-a-price"
      ),
      audit(
        "benefit",
        "Benefit added",
        "“Early access to hangout tickets”",
        "Admin User",
        "2026-08-18T15:05:00.000Z",
        "leader-a-benefit"
      ),
    ],
  }),
  seedPlan({
    id: "leader-annual",
    name: "DANG Leader Annual",
    description: "Leader benefits, billed yearly",
    identifier: "plan_dang_leader_annual",
    tone: "brand",
    currency: "NGN",
    annualPrice: 86_400,
    status: "active",
    access: ["community", "live", "leaderboard"],
    benefits: [
      "Everything in DANG Leader",
      "Two months free vs monthly billing",
    ],
    createdAt: "2025-03-12T09:00:00.000Z",
    updatedAt: "2026-10-02T10:24:00.000Z",
    updatedBy: "Tolu A.",
  }),
  seedPlan({
    id: "boss",
    name: "DANG Boss",
    description: "Leader benefits plus masterclasses, billed yearly",
    identifier: "plan_dang_boss_annual",
    tone: "brand",
    currency: "NGN",
    annualPrice: 86_400,
    status: "active",
    access: ["community", "live", "leaderboard"],
    benefits: ["Quarterly founder masterclass", "Member pricing on courses"],
    createdAt: "2025-05-20T09:00:00.000Z",
    updatedAt: "2026-10-02T10:28:00.000Z",
    updatedBy: "Tolu A.",
  }),
  seedPlan({
    id: "inner-circle",
    name: "Inner Circle",
    description: "Invite-only circle with mentoring, billed yearly",
    identifier: "plan_inner_circle_annual",
    tone: "gold",
    currency: "NGN",
    annualPrice: 240_000,
    status: "inactive",
    access: ["community", "live", "leaderboard", "inner_circle"],
    benefits: ["Quarterly 1:1 mentoring", "Private Inner Circle space"],
    createdAt: "2025-02-01T09:00:00.000Z",
    updatedAt: "2026-07-14T12:00:00.000Z",
    updatedBy: "Admin User",
  }),
  seedPlan({
    id: "leader-usd",
    name: "DANG Leader (USD)",
    description: "Leader plan for members paying from abroad",
    identifier: "plan_dang_leader_monthly_usd",
    tone: "brand",
    currency: "USD",
    monthlyPrice: 15,
    status: "inactive",
    access: ["community", "live", "leaderboard"],
    benefits: ["Join every DANG community space", "Monthly live Q&A with DANG leaders"],
    createdAt: "2025-06-01T09:00:00.000Z",
    updatedAt: "2026-09-01T12:00:00.000Z",
    updatedBy: "Tolu A.",
  }),
  seedPlan({
    id: "baby-annual",
    name: "DANG Baby Annual",
    description: "Entry membership, billed yearly",
    identifier: "plan_dang_baby_annual",
    tone: "gold",
    currency: "NGN",
    annualPrice: 50_000,
    status: "draft",
    access: ["community", "leaderboard"],
    benefits: ["Join every DANG community space"],
    createdAt: "2026-10-10T09:00:00.000Z",
    updatedAt: "2026-10-10T09:00:00.000Z",
    updatedBy: "Admin User",
  }),
];

/* ---------------- Transactions ---------------- */

const COURSES = [
  ["Personal Finance 101", 25_000],
  ["Investing Basics", 10_000],
  ["Brand Yourself", 7_500],
  ["Negotiation Masterclass", 10_000],
  ["Budgeting Bootcamp", 5_000],
  ["Savings Sprint", 5_000],
  ["Side Hustle Starter", 5_000],
] as const;
const EVENTS = [
  ["Hangout Lagos", 10_000],
  ["Hangout Abuja", 7_500],
  ["Founders Brunch", 5_000],
  ["Wellness Retreat", 5_000],
] as const;

let txCounter = 0;
function reference(at: number): string {
  txCounter += 1;
  const d = new Date(at);
  const stamp = `${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}${d.getUTCDate() > 15 ? 2 : 1}`;
  return `DNG-TX-${stamp}-${String(txCounter % 10_000).padStart(4, "0")}`;
}

function fee(amount: number, provider: Provider): number {
  if (provider === "stripe") return Math.round((amount * 0.039 + 0.3) * 100) / 100;
  if (provider === "flutterwave") return Math.min(Math.round(amount * 0.014), 2_000);
  return Math.min(Math.round(amount * 0.015) + (amount >= 2_500 ? 100 : 0), 2_000);
}

function method(provider: Provider): string {
  if (provider === "flutterwave") return pick(["Bank transfer", "Card •••• 2231", "USSD"]);
  if (provider === "stripe") return `Card •••• ${between(1000, 9999)}`;
  return pick([`Card •••• ${between(1000, 9999)}`, "USSD", "Bank transfer"]);
}

function status(): TransactionStatus {
  const r = rand();
  if (r < 0.025) return "failed";
  if (r < 0.03) return "pending";
  if (r < 0.036) return "refunded";
  return "successful";
}

const FAILURES = [
  "Insufficient funds",
  "Card declined by issuer",
  "Transaction timed out",
  "Do not honour",
] as const;

function makeTx(at: number, source: RevenueSource, cust: number): Transaction {
  const usd = source === "membership" && rand() < 0.02;
  const provider: Provider = usd ? "stripe" : rand() < 0.78 ? "paystack" : "flutterwave";
  let item: string;
  let itemDetail: string;
  let amount: number;
  if (source === "membership") {
    const r = rand();
    if (usd) [item, itemDetail, amount] = ["DANG Leader", "Monthly", 15];
    else if (r < 0.47) [item, itemDetail, amount] = ["DANG Baby", "Monthly", 5_000];
    else if (r < 0.985) [item, itemDetail, amount] = ["DANG Leader", "Monthly", 8_000];
    else if (r < 0.993) [item, itemDetail, amount] = ["DANG Leader Annual", "Annual", 86_400];
    else [item, itemDetail, amount] = ["DANG Boss", "Annual", 86_400];
  } else if (source === "course") {
    const [name, price] = pick(COURSES);
    [item, itemDetail, amount] = [name, "Course", price];
  } else {
    const [name, price] = pick(EVENTS);
    const qty = rand() < 0.3 ? 2 : 1;
    [item, itemDetail, amount] = [name, `${qty} × Regular`, price * qty];
  }
  const st = status();
  return {
    id: `tx-${txCounter + 1}`,
    reference: reference(at),
    customer: customer(cust),
    source,
    item,
    itemDetail,
    amount,
    currency: usd ? "USD" : "NGN",
    provider,
    method: method(provider),
    paidAt: iso(at),
    status: st,
    failureReason: st === "failed" ? pick(FAILURES) : undefined,
    fee: st === "successful" || st === "refunded" ? fee(amount, provider) : 0,
  };
}

/** ~90 days of payments; daily volume drifts upward like the design's trend. */
function seedTransactions(): Transaction[] {
  const out: Transaction[] = [];
  for (let d = 89; d >= 0; d -= 1) {
    const growth = 0.75 + ((89 - d) / 89) * 0.45;
    const wave = 1 + Math.sin(d / 3) * 0.12;
    const counts: Record<RevenueSource, number> = {
      membership: Math.round(52 * growth * wave),
      course: Math.round(19 * growth * (1 + Math.cos(d / 4) * 0.2)),
      // Event spikes around hangout weekends.
      event: Math.round((d % 7 === 2 ? 24 : 6) * growth),
    };
    for (const source of ["membership", "course", "event"] as const) {
      for (let i = 0; i < counts[source]; i += 1) {
        // Only past times for today.
        const offset = d === 0 ? rand() * Math.min(DAY, (NOW % DAY) || DAY) : rand() * DAY;
        out.push(makeTx(NOW - d * DAY - offset, source, between(0, CUSTOMER_COUNT - 1)));
      }
    }
  }
  return out.sort((a, b) => b.paidAt.localeCompare(a.paidAt));
}

export const transactionStore: Transaction[] = seedTransactions();

/* ---------------- Subscriptions ---------------- */

const PLAN_MIX: ReadonlyArray<readonly [string, number]> = [
  ["baby", 612],
  ["leader", 438],
  ["leader-annual", 156],
  ["boss", 142],
];

function subStatus(): SubscriptionStatus {
  const r = rand();
  if (r < 0.03) return "past_due";
  if (r < 0.05) return "scheduled_cancel";
  if (r < 0.085) return "expired";
  if (r < 0.1) return "cancelled";
  return "active";
}

function seedSubscriptions(): Subscription[] {
  const out: Subscription[] = [];
  let n = 0;
  for (const [planId, count] of PLAN_MIX) {
    const plan = planStore.find((p) => p.id === planId);
    if (!plan) continue;
    const interval: BillingInterval = plan.monthlyPrice ? "monthly" : "annual";
    const periodDays = interval === "monthly" ? 30 : 365;
    for (let i = 0; i < count; i += 1) {
      n += 1;
      const usd = planId === "leader" && rand() < 0.15;
      const st = subStatus();
      const startedDaysAgo = between(3, 540);
      const intoPeriod = startedDaysAgo % periodDays;
      const periodStart = NOW - intoPeriod * DAY;
      const periodEnd = periodStart + periodDays * DAY;
      const sub: Subscription = {
        id: `sub-${n}`,
        memberCode: `DNG-M-${20_000 + n}`,
        customer: customer(n + 40),
        planId,
        planName: plan.name,
        interval,
        amount: usd ? 15 : (plan.monthlyPrice ?? plan.annualPrice ?? 0),
        currency: usd ? "USD" : plan.currency,
        provider: usd ? "stripe" : rand() < 0.8 ? "paystack" : "flutterwave",
        status: st,
        startedAt: daysAgo(startedDaysAgo),
        periodStart: iso(periodStart),
        periodEnd: iso(periodEnd),
      };
      if (st === "active") sub.nextRenewalAt = iso(periodEnd);
      if (st === "past_due") {
        sub.nextRenewalAt = daysAhead(between(1, 4));
        sub.retryAt = sub.nextRenewalAt;
        sub.graceEndsAt = daysAhead(between(5, 7));
      }
      if (st === "scheduled_cancel") sub.cancelAt = iso(periodEnd);
      out.push(sub);
    }
  }
  return out;
}

export const subscriptionStore: Subscription[] = seedSubscriptions();

/** The subscriber from the detail design, pinned to the top of the list. */
const featured = (
  id: string,
  name: string,
  memberId: string,
  email: string,
  memberCode: string,
  st: SubscriptionStatus,
  extra: Partial<Subscription>
): Subscription => ({
  id,
  memberCode,
  customer: { memberId, name, email },
  planId: "leader",
  planName: "DANG Leader",
  interval: "monthly",
  amount: 8_000,
  currency: "NGN",
  provider: "paystack",
  status: st,
  startedAt: daysAgo(100),
  periodStart: daysAgo(17),
  periodEnd: daysAhead(13),
  ...extra,
});

subscriptionStore.unshift(
  featured("sub-amara", "Amara Johnson", "m1", "amara.j@gmail.com", "DNG-M-20102", "active", {
    startedAt: "2026-07-12T09:00:00.000Z",
    periodStart: daysAgo(9),
    periodEnd: daysAhead(21),
    nextRenewalAt: daysAhead(21),
  }),
  featured("sub-ifeoma", "Ifeoma Obi", "m6", "ifeoma.obi@gmail.com", "DNG-M-20417", "expired", {
    startedAt: daysAgo(19),
    periodStart: daysAgo(19),
    periodEnd: daysAhead(11),
    nextRenewalAt: daysAhead(2),
    retryAt: daysAhead(2),
    graceEndsAt: daysAhead(5),
  }),
  featured("sub-kelechi", "Kelechi Nwosu", "m7", "kelechi.n@gmail.com", "DNG-M-20388", "active", {
    startedAt: daysAgo(14),
    periodStart: daysAgo(14),
    periodEnd: daysAhead(16),
    nextRenewalAt: daysAhead(16),
  }),
  featured("sub-bisi", "Bisi Lawal", "m8", "bisi.lawal@gmail.com", "DNG-M-20251", "scheduled_cancel", {
    periodStart: daysAgo(6),
    periodEnd: daysAhead(24),
    cancelAt: daysAhead(24),
  })
);
