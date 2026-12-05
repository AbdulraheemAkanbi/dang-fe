import type { AnonFlag, AnonMark, AnonPost, AnonRejectReason, AnonStatus } from "../types";

const MIN = 60_000;
const NOW = Date.now();
const ago = (minutes: number) => new Date(NOW - minutes * MIN).toISOString();

/** Anonymous posts go live within this many hours. */
export const PROMISE_HOURS = 6;

export const ANON_FLAG_LABEL: Record<AnonFlag, string> = { check: "Check this one", spam: "Looks like spam" };

export const REJECT_REASON_LABEL: Record<AnonRejectReason, string> = {
  selling: "Selling or self promotion",
  identifies: "Names or identifies someone",
  unkind: "Unkind or harassing",
  not_anonymous: "Belongs on her own profile, not anonymous",
  off_topic: "Off topic for this space",
  other: "Something else",
};

export const ANON_SPACES = ["Money in the Room", "Wellness & Rest", "Wealth Building", "Entrepreneurship", "Style Circle", "Motherhood", "Confessions", "Career Growth"];

const CLEAR: AnonMark = { kind: "clear", title: "Nothing else", detail: "No spam signals, no links, no contact details, not a repeat of anything in the queue." };
const NOTHING: AnonMark[] = [{ kind: "clear", title: "Nothing marked", detail: "No safety language, no spam signals, no links or contact details." }];

function post(id: number, text: string, space: string, minutes: number, flag: AnonFlag | null, marks: AnonMark[], status: AnonStatus = "waiting", extra: Partial<AnonPost> = {}): AnonPost {
  return { id: `ANON-${String(id).padStart(4, "0")}`, text, space, submittedAt: ago(minutes), status, flag, marks, unmasked: false, ...extra };
}

const WAITING: AnonPost[] = [
  post(412, "I have been pretending to my family that the business is fine for about a year now. It is not. I owe two suppliers and I do not know how to say it out loud.", "Money in the Room", 6, null, NOTHING),
  post(
    411,
    "Does anyone else cry in the car before going back inside? I am functioning. I promise. I just need to know it is not only me.",
    "Wellness & Rest",
    22,
    "check",
    [
      { kind: "safety", title: "Language the safety check watches for", detail: "“cry”, “not only me”. Low confidence. It is almost certainly fine, but read it before you release it." },
      CLEAR,
    ]
  ),
  post(410, "I lent my sister 1.2 million naira in March and she has stopped picking my calls. How do I ask for it back without ending the relationship?", "Wealth Building", 60, null, NOTHING),
  post(409, "My co-founder is my best friend and I think I have to buy her out. I have been avoiding the conversation for months. How did you do it?", "Entrepreneurship", 120, null, NOTHING),
  post(
    408,
    "Follow my page for cheap ankara, link in my bio, serious buyers only",
    "Style Circle",
    180,
    "spam",
    [
      { kind: "spam", title: "Looks like selling", detail: "“cheap”, “link in my bio”, “serious buyers”. Matches three earlier spam posts in Style Circle." },
      { kind: "clear", title: "No safety language", detail: "Nothing the safety check watches for." },
    ]
  ),
  post(407, "Three years in and I still do not feel like her mother. I love her. I just feel like I am babysitting someone else’s child and nobody talks about it.", "Motherhood", 300, null, NOTHING),
];

const APPROVED_TEXTS = [
  "How do you say no to family asking for money every month without feeling like a bad daughter?",
  "I got the promotion and I feel nothing. Is that normal?",
  "Started therapy this month. Scared but proud of myself.",
  "Anyone else hiding their savings from their husband? Asking for me.",
  "I want to leave my job to run the business full time but I am terrified.",
  "My mum keeps comparing me to my cousins. I am 34.",
  "Does it get easier after the first year of marriage?",
];

/** 84 approved this week plus older ones, so the scope counts match the design. */
const approved: AnonPost[] = Array.from({ length: 96 }, (_, i) => {
  const minutes = i < 84 ? 400 + i * 110 : 8 * 1440 + i * 200;
  const p = post(406 - i, APPROVED_TEXTS[i % APPROVED_TEXTS.length]!, ANON_SPACES[i % ANON_SPACES.length]!, minutes, null, NOTHING, "approved");
  return { ...p, decidedAt: ago(minutes - 90 - (i % 4) * 20), decidedById: ["nifemi", "ridwan", "nifemi", "ifedayo"][i % 4] };
});

const REJECTED: Array<[string, string, AnonRejectReason]> = [
  ["DM me for cheap hair bundles, wholesale price", "Style Circle", "selling"],
  ["Everyone should know that Bukola from Lekki owes me money", "Wealth Building", "identifies"],
  ["You women are too emotional, that is why", "Career Growth", "unkind"],
  ["Join my forex class, 30% returns monthly", "Money in the Room", "selling"],
  ["My new salon is open on Admiralty Way, come through", "Entrepreneurship", "not_anonymous"],
  ["Who watched the match last night", "Motherhood", "off_topic"],
  ["Click this link to claim your free gift", "Wellness & Rest", "selling"],
];

const rejected: AnonPost[] = REJECTED.map(([text, space, reason], i) => {
  const minutes = 600 + i * 900;
  const p = post(300 - i, text, space, minutes, reason === "selling" ? "spam" : null, NOTHING, "rejected");
  return { ...p, decidedAt: ago(minutes - 60), decidedById: i % 2 ? "ridwan" : "nifemi", rejectReason: reason };
});

export const anonStore: AnonPost[] = [...WAITING, ...approved, ...rejected];
