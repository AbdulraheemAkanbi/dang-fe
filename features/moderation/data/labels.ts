import type { AnonFlag, AnonRejectReason, LogAction, LogActionGroup, Priority, ReportKind, ReportOutcome, ReportReason } from "../types";

/** Labels and fixed choices shared by the moderation screens and the API mapping. */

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

/* ---------------- Action log ---------------- */

export const ACTION_GROUP: Partial<Record<LogAction, LogActionGroup>> = {
  warn: "warnings",
  suspend: "suspensions",
  lift: "suspensions",
  ban: "bans",
  remove: "removed",
  dismiss: "dismissed",
  unmask: "unmasks",
  approve: "reviewed",
  reject: "reviewed",
  checkin: "crisis",
  resources: "crisis",
  checked_in: "crisis",
  escalate: "crisis",
  close: "crisis",
};

export const GROUP_LABEL: Record<LogActionGroup, string> = {
  warnings: "Warnings",
  suspensions: "Suspensions",
  bans: "Bans",
  removed: "Content removed",
  dismissed: "Reports dismissed",
  reviewed: "Posts reviewed",
  crisis: "Crisis signals",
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
  escalate: "Escalated to the Owner",
  approve: "Approved an anonymous post",
  reject: "Rejected an anonymous post",
  close: "Closed a crisis signal",
  other: "Moderation action",
};

/* ---------------- Anonymous queue ---------------- */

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


/** What people see for a case, signal or post: "MOD-0042" when the API sends one, else the id. */
export const ref = (x: { id: string; code?: string }) => x.code ?? x.id;
