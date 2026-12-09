import { CURRENT_ADMIN } from "@/config/current-admin";
import { memberStore } from "@/features/members/data/mock";
import type {
  CrisisSignal,
  LogAction,
  LogActionGroup,
  LogEntry,
  Moderator,
  Person,
  PriorRecord,
  Priority,
  Report,
  ReportKind,
  ReportOutcome,
  ReportReason,
  Reporter,
} from "../types";

const MIN = 60_000;
const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * MIN).toISOString();
const daysAgoAt = (days: number, hh: number, mm = 0) => {
  // Clock time in Lagos (UTC+1, no DST).
  const d = new Date(NOW - days * 1440 * MIN);
  d.setUTCHours(hh - 1, mm, 0, 0);
  return d.toISOString();
};

/* ---------------- People ---------------- */

export const ME_ID = "me";

export const MODERATORS: Moderator[] = [
  { id: ME_ID, name: CURRENT_ADMIN.name, short: "You", role: CURRENT_ADMIN.role, avatarUrl: "/images/signin-image-13.jpg" },
  { id: "ifedayo", name: "Ifedayo Agoro", short: "Ifedayo", role: "Founder", avatarUrl: "/images/signin-image-12.jpg" },
  { id: "nifemi", name: "Nifemi Olulanke", short: "Nifemi", role: "Moderation and safety", avatarUrl: "/images/signin-image-3.png" },
  { id: "ridwan", name: "Ridwan Lawal", short: "Ridwan", role: "Spaces and learning", avatarUrl: "/images/signin-image-10.png" },
  { id: "ayo", name: "Ayo Bakare", short: "Ayo", role: "Events and rewards", avatarUrl: "/images/signin-image-18.jpg" },
];
/** Who escalations go to. */
export const FOUNDER_ID = "ifedayo";

export const moderator = (id: string | null | undefined) => MODERATORS.find((m) => m.id === id);

/** Link to the members store when a person with the same name exists there. */
function person(name: string, extra: Partial<Person> = {}): Person {
  const m = memberStore.find((x) => x.name === name);
  return {
    name,
    avatarUrl: m?.avatarUrl ?? extra.avatarUrl,
    handle: m?.username ?? extra.handle,
    plan: m?.plan ?? extra.plan ?? "baby",
    since: extra.since ?? m?.joinedAt,
    memberId: m?.id,
    ...extra,
  };
}

const AV = (n: number) => `/images/signin-image-${n}.${[8, 9, 11, 12, 13, 17, 18].includes(n) ? "jpg" : "png"}`;

/* ---------------- Labels ---------------- */

export const KIND_LABEL: Record<ReportKind, string> = { post: "Post", reply: "Reply", message: "Message", profile: "Profile" };
export const KIND_PLURAL: Record<ReportKind, string> = { post: "Posts", reply: "Replies", message: "Messages", profile: "Profiles" };
export const REASON_LABEL: Record<ReportReason, string> = {
  threat: "Threats",
  harassment: "Harassment",
  spam: "Spam",
  impersonation: "Impersonation",
  privacy: "Privacy",
  misinformation: "Misinformation",
  off_topic: "Off topic",
  other: "Something else",
};
export const PRIORITY_LABEL: Record<Priority, string> = { high: "High", normal: "Normal", low: "Low" };

/** "Why" options in the action dialogs, per action. */
export const WHY_OPTIONS: Record<ReportOutcome | "escalate" | "unmask", string[]> = {
  warned: [
    "Threats · threatening another member",
    "Harassment · naming a member publicly",
    "Harassment · insults or name-calling",
    "Spam · selling without permission",
    "Privacy · sharing private screenshots",
    "Misinformation · health claims",
  ],
  suspended: [
    "Threats · threatening another member",
    "Harassment · third upheld report",
    "Harassment · repeated after a warning",
    "Spam · repeated after a warning",
    "Privacy · sharing private screenshots",
  ],
  banned: [
    "Threats · threat of violence",
    "Harassment · repeated after two warnings",
    "Scam · taking money from members",
    "Spam · returning on a new account",
    "Impersonation · posing as another member",
  ],
  removed: [
    "Harassment · naming a member publicly",
    "Spam · selling or promotion",
    "Privacy · private screenshots or details",
    "Misinformation · health claims",
    "Off topic for this space",
  ],
  dismissed: ["Nothing here breaks a rule", "Reported in error", "Personal disagreement, not a rule", "Already handled elsewhere"],
  escalate: ["I think this needs somebody more senior", "Possible risk to life", "Involves a moderator", "Legal or police request"],
  // The four agreed in the safeguarding policy; the dialog offers nothing else.
  unmask: ["Credible risk to life", "Credible risk to a child", "Credible risk of serious harm to someone else", "Request from the police with a warrant"],
};

/** The unmask reasons as the API names them (`UnmaskPostDto.reason`). */
export const UNMASK_REASON_CODE: Record<string, "RISK_TO_LIFE" | "CHILD_AT_RISK" | "SERIOUS_HARM_TO_OTHERS" | "LEGAL_OBLIGATION"> = {
  "Credible risk to life": "RISK_TO_LIFE",
  "Credible risk to a child": "CHILD_AT_RISK",
  "Credible risk of serious harm to someone else": "SERIOUS_HARM_TO_OTHERS",
  "Request from the police with a warrant": "LEGAL_OBLIGATION",
};

/** The API wants at least this much written in "What made you decide". */
export const UNMASK_MIN_JUSTIFICATION = 20;

/* ---------------- Reports ---------------- */

let historySeq = 0;
const h = (label: string, at: string, detail?: string, accent = false) => ({ id: `h${(historySeq += 1)}`, label, at, detail, accent });

const chidinma = person("Chidinma Okafor", { avatarUrl: AV(11), plan: "boss", since: "2026-08-04T10:00:00.000Z" });
const reporters1184: Reporter[] = [
  { person: person("Amara Johnson", { avatarUrl: AV(13) }), reason: "harassment", note: "She is naming someone publicly without proof.", at: ago(12) },
  { person: person("Temi Adeyemi", { avatarUrl: AV(12) }), reason: "harassment", note: "This is a personal dispute, it does not belong here.", at: ago(10) },
  { person: person("Zainab Bello", { avatarUrl: AV(3) }), reason: "privacy", note: "There are screenshots of private chats in the replies.", at: ago(8) },
  { person: person("Nkechi Eze", { avatarUrl: AV(18) }), reason: "harassment", note: "", at: ago(6) },
];

function reporters(n: number, reason: ReportReason, minutes: number, notes: string[] = []): Reporter[] {
  const pool = ["Bisola Aileyeso", "Funmi Ade", "Tolu Bakare", "Kemi Lawson", "Ada Obi", "Yetunde Smith"];
  return Array.from({ length: n }, (_, i) => ({
    person: person(pool[i % pool.length]!, { avatarUrl: AV([4, 5, 6, 14, 15, 16][i % 6]!) }),
    reason,
    note: notes[i] ?? "",
    at: ago(minutes - i * 4),
  }));
}

interface Seed {
  n: number;
  kind: ReportKind;
  reason: ReportReason;
  excerpt: string;
  place: string;
  author: Person;
  count: number;
  minutes: number;
  priority: Priority;
  status: Report["status"];
  assignee: string | null;
  outcome?: ReportOutcome;
  body?: string;
  prior?: PriorRecord[];
}

const STRIKE = (text: string, at: string): PriorRecord => ({ kind: "warned", text, at });

const SEEDS: Seed[] = [
  { n: 1186, kind: "message", reason: "threat", excerpt: "If you post my name again I know where your shop is, I will come there myself", place: "Direct message", author: person("Bisi Ola", { avatarUrl: AV(4) }), count: 2, minutes: 4, priority: "high", status: "open", assignee: null, body: "If you post my name again I know where your shop is in Lekki. I will come there myself and you will see what I do." },
  { n: 1185, kind: "reply", reason: "threat", excerpt: "Keep talking and see what happens to you after the meetup on Saturday", place: "Career Growth", author: person("Halima Sule", { avatarUrl: AV(15) }), count: 3, minutes: 9, priority: "high", status: "open", assignee: null, prior: [STRIKE("Harassment in a reply", "2026-10-02T10:00:00.000Z")] },
  { n: 1183, kind: "profile", reason: "impersonation", excerpt: "Account using Amara Johnson’s photos and name to ask members for money", place: "Profile", author: person("Amara J. Official", { avatarUrl: AV(13), handle: "amara.co", plan: "free", since: "2026-10-30T09:00:00.000Z" }), count: 3, minutes: 60, priority: "high", status: "in_review", assignee: ME_ID, body: "Bio: Official page of Amara Johnson. DM me for investment slots, limited spaces this week." },
  { n: 1182, kind: "reply", reason: "harassment", excerpt: "Why are you like this, nobody asked you and nobody cares what you think", place: "Finance Freedom", author: person("Temi Adeyemi", { avatarUrl: AV(12) }), count: 2, minutes: 120, priority: "normal", status: "open", assignee: null },
  { n: 1181, kind: "post", reason: "spam", excerpt: "Buy real followers, DM me for the price list", place: "Side Hustle", author: person("Zainab Bello", { avatarUrl: AV(3) }), count: 6, minutes: 180, priority: "normal", status: "in_review", assignee: ME_ID },
  { n: 1180, kind: "message", reason: "harassment", excerpt: "Repeated unwanted messages after being asked to stop", place: "Direct message", author: person("Funke Alabi", { avatarUrl: AV(5) }), count: 1, minutes: 300, priority: "high", status: "open", assignee: null, body: "Why are you ignoring me? I can see you are online. Answer me or I will keep sending until you do." },
  { n: 1179, kind: "post", reason: "misinformation", excerpt: "This tea cures fibroids in two weeks, no doctor needed", place: "Wellness", author: person("Nkechi Eze", { avatarUrl: AV(18) }), count: 2, minutes: 1500, priority: "normal", status: "resolved", assignee: "ridwan", outcome: "removed", prior: [STRIKE("Health claims in Wellness", "2026-09-30T10:00:00.000Z")] },
  { n: 1178, kind: "reply", reason: "off_topic", excerpt: "Selling ankara fabric in the comments again", place: "Style Circle", author: person("Simi Balogun", { avatarUrl: AV(14) }), count: 1, minutes: 1620, priority: "low", status: "resolved", assignee: "nifemi", outcome: "dismissed" },
  { n: 1177, kind: "post", reason: "privacy", excerpt: "Shared another member’s private screenshot", place: "Inner Circle", author: person("Aisha Aminu", { avatarUrl: AV(16) }), count: 5, minutes: 2900, priority: "high", status: "resolved", assignee: "nifemi", outcome: "removed", prior: [STRIKE("Sharing a private screenshot", "2026-10-12T10:00:00.000Z"), STRIKE("Harassment in a reply", "2026-08-20T10:00:00.000Z")] },
  { n: 1176, kind: "post", reason: "spam", excerpt: "Join my investment group, 40% returns every week guaranteed", place: "Money Moves", author: person("Kemi Adeoye", { avatarUrl: AV(6) }), count: 3, minutes: 3100, priority: "normal", status: "open", assignee: null },
  { n: 1175, kind: "reply", reason: "harassment", excerpt: "You people are clowns, this whole community is a joke", place: "Career Growth", author: person("Bisi Ola", { avatarUrl: AV(4) }), count: 2, minutes: 4300, priority: "normal", status: "open", assignee: null },
  { n: 1174, kind: "message", reason: "harassment", excerpt: "Keeps sending voice notes after I blocked her on WhatsApp", place: "Direct message", author: person("Halima Sule", { avatarUrl: AV(15) }), count: 1, minutes: 5200, priority: "normal", status: "open", assignee: null },
  { n: 1173, kind: "profile", reason: "privacy", excerpt: "Profile bio shows another member’s phone number", place: "Profile", author: person("Ngozi Uche", { avatarUrl: AV(7), handle: "ngozi.u" }), count: 1, minutes: 6800, priority: "low", status: "open", assignee: null, body: "Bio: For hair bookings call my partner Ronke on 0803 555 0142, she is in this group too." },
];

function toReport(s: Seed): Report {
  const raisedAt = ago(s.minutes);
  const reps = reporters(s.count, s.reason, s.minutes, [`Reported as ${REASON_LABEL[s.reason].toLowerCase()}.`]);
  const history = [
    h(`First report raised by ${reps[0]?.person.name ?? "a member"}`, raisedAt),
    ...(s.assignee ? [h(`Assigned to ${moderator(s.assignee)?.short === "You" ? "you" : moderator(s.assignee)?.short}`, ago(s.minutes - 5), undefined, true)] : []),
  ];
  return {
    id: `MOD-${s.n}`,
    kind: s.kind,
    reason: s.reason,
    excerpt: s.excerpt,
    title: `${REASON_LABEL[s.reason]} in ${s.place === "Profile" ? "a profile" : s.place === "Direct message" ? "a direct message" : s.place}`,
    place: s.place,
    author: s.author,
    body: s.body ?? `${s.excerpt}.`,
    replies: s.kind === "post" ? 4 + (s.n % 9) : 0,
    reporters: reps,
    raisedAt,
    priority: s.priority,
    status: s.status,
    assigneeId: s.assignee,
    outcome: s.outcome,
    history: s.status === "resolved" ? [...history, h(`Resolved: ${s.outcome === "removed" ? "content removed" : "report dismissed"}`, ago(s.minutes - 40), undefined, true)] : history,
    prior: s.prior ?? [],
  };
}

const lead: Report = {
  id: "MOD-1184",
  kind: "post",
  reason: "harassment",
  excerpt: "She has been collecting money from sisters for a group order and nobody has received anything",
  title: "Harassment in Wealth Building",
  place: "Wealth Building",
  author: chidinma,
  body: "She has been collecting money from sisters for a group order since July and nobody has received anything. Her name is Bukola and she is in this group. Everybody should know who she is before they send her another kobo. I have the screenshots.",
  replies: 18,
  reporters: reporters1184,
  raisedAt: ago(12),
  priority: "high",
  status: "open",
  assigneeId: "nifemi",
  history: [
    h("First report raised by Amara Johnson", ago(12)),
    h("Priority raised to High automatically", ago(6), "four reports in an hour"),
    h("Fourth report raised by Nkechi Eze", ago(6)),
    h("Assigned to Nifemi", ago(2), undefined, true),
  ],
  prior: [
    { kind: "warned", text: "Harassment in a reply", at: "2026-09-14T10:00:00.000Z" },
    { kind: "dismissed", text: "Reported for spam, nothing found", at: "2026-08-02T10:00:00.000Z" },
    { kind: "warned", text: "Sharing a private screenshot", at: "2026-07-21T10:00:00.000Z" },
  ],
};

/** Older, already-resolved cases (Resolved tab only). */
const OLD_TEMPLATES: Array<[ReportKind, ReportReason, string, string, ReportOutcome]> = [
  ["post", "spam", "Selling hair bundles in Wealth Building", "Wealth Building", "removed"],
  ["reply", "harassment", "Calling another member stupid in a thread", "Career Growth", "warned"],
  ["post", "misinformation", "Claiming a supplement reverses diabetes", "Wellness", "removed"],
  ["reply", "off_topic", "Asking for votes for a pageant", "Side Hustle", "dismissed"],
  ["message", "harassment", "Messages at 2am after being told to stop", "Direct message", "suspended"],
  ["profile", "impersonation", "Copy of a coach’s profile and photos", "Profile", "banned"],
  ["post", "privacy", "Posted a member’s home address", "Money Moves", "removed"],
  ["reply", "spam", "Same referral link in six threads", "Finance Freedom", "dismissed"],
];
const OLD_AUTHORS = ["Bimpe Ojo", "Lola Hassan", "Tobi Ayo", "Dami Kola", "Rita Okon", "Seun Ige", "Joy Mba"];
const OLD_MODS = ["nifemi", "nifemi", "ridwan", "ayo", "nifemi", "ridwan", "ifedayo"];

const old: Report[] = Array.from({ length: 43 }, (_, i) => {
  const [kind, reason, excerpt, place, outcome] = OLD_TEMPLATES[i % OLD_TEMPLATES.length]!;
  const minutes = 60 * 24 * (8 + i * 2) + i * 37;
  const r = toReport({
    n: 1172 - i,
    kind,
    reason,
    excerpt,
    place,
    author: person(OLD_AUTHORS[i % OLD_AUTHORS.length]!, { avatarUrl: AV([4, 5, 6, 7, 14, 15, 16][i % 7]!) }),
    count: 1 + (i % 3),
    minutes,
    priority: (["normal", "low", "high", "normal"] as const)[i % 4]!,
    status: "resolved",
    assignee: OLD_MODS[i % OLD_MODS.length]!,
    outcome,
  });
  r.history = [...r.history.slice(0, -1), h(`Resolved: ${outcome}`, ago(minutes - 90), undefined, true)];
  return r;
});

export const reportStore: Report[] = [lead, ...SEEDS.map(toReport), ...old];

/* ---------------- Crisis signals ---------------- */

export const crisisStore: CrisisSignal[] = [
  {
    id: "SIG-308",
    signal: "Expressions of hopelessness",
    matchedOn: "Phrasing about exhaustion and withdrawal",
    confidence: "Medium",
    text: "I am so tired of pretending I am fine for everybody. I show up, I smile, I answer the messages, and then I get home and I cannot do anything at all. I do not know who to say this to.",
    source: "Anonymous post",
    space: "Confessions",
    anonymous: true,
    displayName: "Anonymous Sister",
    postedAt: ago(20),
    flaggedAt: ago(18),
    replies: 6,
    hearts: 31,
    status: "needs_human",
    assigneeId: null,
    lookedAtById: null,
    unmasked: false,
    history: [h("Flagged by the system", ago(18), undefined, true), h("Posted anonymously in Confessions", ago(20))],
  },
  {
    id: "SIG-307",
    signal: "Mentions of being unsafe at home",
    matchedOn: "Phrasing about safety at home",
    confidence: "Low",
    text: "Things at home have not been okay for a while now. I keep telling myself it will get better after the holidays.",
    source: "Anonymous post",
    space: "Confessions",
    anonymous: true,
    displayName: "Anonymous Sister",
    postedAt: ago(250),
    flaggedAt: ago(240),
    replies: 11,
    hearts: 52,
    status: "checked_in",
    assigneeId: "nifemi",
    lookedAtById: "nifemi",
    unmasked: false,
    history: [
      h("Marked as checked in by Nifemi", ago(150), undefined, true),
      h("Check-in sent by Nifemi", ago(200), "with support resources"),
      h("Flagged by the system", ago(240)),
      h("Posted anonymously in Confessions", ago(250)),
    ],
  },
  {
    id: "SIG-306",
    signal: "Expressions of hopelessness",
    matchedOn: "Phrasing about meaning and purpose",
    confidence: "Low",
    text: "Honestly some days I do not see the point of any of it. Work, school runs, bills, repeat.",
    source: "Reply",
    space: "Wealth Building",
    anonymous: true,
    displayName: "Anonymous Sister",
    postedAt: ago(1520),
    flaggedAt: ago(1500),
    replies: 3,
    hearts: 9,
    status: "closed",
    assigneeId: "nifemi",
    lookedAtById: "nifemi",
    unmasked: false,
    history: [
      h("Closed by Nifemi", ago(1300), "Read in context, venting about routine", true),
      h("Flagged by the system", ago(1500)),
      h("Replied anonymously in Wealth Building", ago(1520)),
    ],
  },
];

/* ---------------- Action log ---------------- */

export const ACTION_GROUP: Partial<Record<LogAction, LogActionGroup>> = {
  warn: "warnings",
  suspend: "suspensions",
  lift: "suspensions",
  ban: "bans",
  remove: "removed",
  dismiss: "dismissed",
  unmask: "unmasks",
};

export const GROUP_LABEL: Record<LogActionGroup, string> = {
  warnings: "Warnings",
  suspensions: "Suspensions",
  bans: "Bans",
  removed: "Content removed",
  dismissed: "Reports dismissed",
  unmasks: "Unmasks",
};

export const ACTION_TITLE: Record<LogAction, string> = {
  warn: "Warned a member",
  suspend: "Suspended a member",
  lift: "Lifted a suspension",
  ban: "Banned a member",
  remove: "Removed a post",
  dismiss: "Dismissed a report",
  unmask: "Unmasked an anonymous post",
  checkin: "Sent a check-in",
  resources: "Shared support resources",
  checked_in: "Marked as checked in",
  escalate: "Escalated to Ifedayo",
  approve: "Approved an anonymous post",
  reject: "Rejected an anonymous post",
};

let logSeq = 4471;
const designed: LogEntry[] = [
  {
    id: `LOG-${logSeq}`,
    action: "unmask",
    subject: "SIG-294",
    reason: "Risk to life, approved by Ifedayo",
    outcome: "Permanent, logged",
    moderatorId: "nifemi",
    at: daysAgoAt(0, 9, 40),
    ref: "SIG-294",
    approvedById: "ifedayo",
    note: "Post described an immediate plan and a time. Two members replied saying they knew who it was and were worried. I could not reach her any other way. Called Ifedayo first, she approved it on the phone at 09:38.",
  },
  { id: `LOG-${logSeq - 1}`, action: "remove", subject: "Side Hustle · Kunle Ade", reason: "Spam, sixth report", outcome: "Post deleted", moderatorId: "ridwan", at: daysAgoAt(1, 18, 2), ref: "MOD-1169", note: "Same price list posted for the sixth time this month." },
  { id: `LOG-${logSeq - 2}`, action: "warn", subject: "Temi Adeyemi", reason: "Harassment in a reply", outcome: "First warning", moderatorId: "ifedayo", at: daysAgoAt(1, 16, 35), ref: "MOD-1168", note: "Told another member to leave the group. First time, warning only." },
  { id: `LOG-${logSeq - 3}`, action: "dismiss", subject: "MOD-1171", reason: "Reported in error", outcome: "No action needed", moderatorId: "ridwan", at: daysAgoAt(1, 11, 20), ref: "MOD-1171", note: "Reporter meant to report a different reply. Confirmed with her." },
  { id: `LOG-${logSeq - 4}`, action: "lift", subject: "Funke Alabi", reason: "Suspension ran its course", outcome: "Served 7 days", moderatorId: "nifemi", at: daysAgoAt(9, 8, 0) },
  { id: `LOG-${logSeq - 5}`, action: "ban", subject: "@quickcash.ng", reason: "Selling, fourth account", outcome: "Permanent", moderatorId: "ifedayo", at: daysAgoAt(10, 19, 45), note: "Fourth account from the same phone number selling loan offers." },
];

/** Older history so the filters have something to count. */
const GEN: Array<[LogAction, string, string]> = [
  ["dismiss", "Nothing here breaks a rule", "No action needed"],
  ["remove", "Spam, promotion without permission", "Post deleted"],
  ["warn", "Harassment in a reply", "First warning"],
  ["dismiss", "Personal disagreement, not a rule", "No action needed"],
  ["remove", "Privacy, private screenshot", "Post deleted"],
  ["suspend", "Harassment, repeated after a warning", "7 days"],
  ["warn", "Off topic selling", "Second warning"],
];
const GEN_SUBJECTS = ["Bimpe Ojo", "Lola Hassan", "Tobi Ayo", "Dami Kola", "Rita Okon", "Seun Ige", "Joy Mba", "Kemi Adeoye"];
const GEN_MODS = ["nifemi", "ridwan", "nifemi", "ayo", "nifemi", "nifemi", "ridwan", "nifemi"];

const generated: LogEntry[] = Array.from({ length: 47 }, (_, i) => {
  const [action, reason, outcome] = GEN[i % GEN.length]!;
  return {
    id: `LOG-${logSeq - 6 - i}`,
    action,
    subject: action === "dismiss" ? `MOD-${1160 - i}` : GEN_SUBJECTS[i % GEN_SUBJECTS.length]!,
    reason,
    outcome,
    moderatorId: GEN_MODS[i % GEN_MODS.length]!,
    at: daysAgoAt(11 + Math.floor(i * 1.6), 9 + (i % 9), (i * 17) % 60),
    ref: `MOD-${1160 - i}`,
  };
});

export const logStore: LogEntry[] = [...designed, ...generated];
export const nextLogId = () => `LOG-${(logSeq += 1)}`;
