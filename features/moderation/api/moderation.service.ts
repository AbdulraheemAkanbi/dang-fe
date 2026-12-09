import { CURRENT_ADMIN } from "@/config/current-admin";
import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { memberStore } from "@/features/members/data/mock";
import { recordAudit } from "@/features/settings/data/mock";
import {
  ACTION_GROUP,
  crisisStore,
  FOUNDER_ID,
  logStore,
  ME_ID,
  moderator,
  nextLogId,
  reportStore,
  UNMASK_MIN_JUSTIFICATION,
  UNMASK_REASON_CODE,
} from "../data/mock";
import { anonStore, PROMISE_HOURS, REJECT_REASON_LABEL } from "../data/anonymous";
import type {
  AnonFilters,
  AnonList,
  AnonPost,
  AnonRejectReason,
  AnonReview,
  AnonScope,
  AnonStats,
  CrisisActionInput,
  CrisisFilters,
  CrisisList,
  CrisisSignal,
  CrisisStatus,
  LogAction,
  LogEntry,
  LogFilters,
  LogList,
  LogRange,
  ModerationStats,
  Priority,
  Report,
  ReportActionInput,
  ReportFilters,
  ReportKind,
  ReportList,
  ReportReason,
  ReportRow,
  ReportScope,
} from "../types";

const delay = (ms = 300): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = 86_400_000;

const KINDS: ReportKind[] = ["post", "reply", "message", "profile"];
const REASONS: ReportReason[] = ["threat", "harassment", "spam", "impersonation", "privacy", "misinformation", "off_topic", "other"];
const PRIORITIES: Priority[] = ["high", "normal", "low"];

function findReport(id: string): Report {
  const r = reportStore.find((x) => x.id === id);
  if (!r) throw new ApiError(404, "Case not found");
  return r;
}
function findSignal(id: string): CrisisSignal {
  const s = crisisStore.find((x) => x.id === id);
  if (!s) throw new ApiError(404, "Signal not found");
  return s;
}

const meName = (id: string | null) => (id === ME_ID ? "you" : (moderator(id)?.short ?? "nobody"));
const stamp = (label: string, detail?: string) => ({ id: createId(), label, detail, at: new Date().toISOString(), accent: true });

function log(entry: Omit<LogEntry, "id" | "at" | "moderatorId">): LogEntry {
  const e: LogEntry = { id: nextLogId(), at: new Date().toISOString(), moderatorId: ME_ID, ...entry };
  logStore.unshift(e);
  return e;
}

/** "All" is the working week: everything raised in the last 7 days. Resolved is every resolved case. */
function inScope(r: Report, scope: ReportScope, now: number): boolean {
  if (scope === "resolved") return r.status === "resolved";
  if (scope === "all") return now - new Date(r.raisedAt).getTime() < 7 * DAY;
  if (r.status === "resolved") return false;
  return scope === "unassigned" ? r.assigneeId === null : r.assigneeId === ME_ID;
}

/** Strikes are upheld warnings and suspensions; reports count every case raised against the member. */
function withRecord(r: Report): ReportRow {
  const m = memberStore.find((x) => x.id === r.author.memberId);
  const theirs = reportStore.filter((x) => x.author.name === r.author.name);
  const strikes = r.prior.filter((p) => p.kind === "warned" || p.kind === "suspended").length;
  return {
    ...r,
    record: {
      strikes,
      reports: theirs.reduce((n, x) => n + x.reporters.length, 0),
      posts: m?.posts ?? 0,
      spaces: m?.communities ?? 0,
    },
  };
}

function findAnon(id: string): AnonPost {
  const p = anonStore.find((x) => x.id === id);
  if (!p) throw new ApiError(404, "Post not found");
  return p;
}

const WAIT_RANGE: Record<AnonFilters["wait"], [number, number]> = { any: [0, Infinity], under1h: [0, 60], "1to3h": [60, 180], over3h: [180, Infinity] };

function inAnonScope(p: AnonPost, scope: AnonScope) {
  return scope === "flagged" ? p.status === "waiting" && p.flag !== null : p.status === scope;
}

/** Review order: posts the safety check marked first, then oldest first, so nothing breaks the promise. */
function reviewQueue(): AnonPost[] {
  return anonStore
    .filter((p) => p.status === "waiting")
    .sort((a, b) => Number(b.flag === "check") - Number(a.flag === "check") || a.submittedAt.localeCompare(b.submittedAt));
}

function tally<K extends string>(items: Report[], key: (r: Report) => K, keys: readonly K[]) {
  const out = { all: items.length } as Record<K | "all", number>;
  for (const k of keys) out[k] = items.filter((r) => key(r) === k).length;
  return out;
}

const RANGE_DAYS: Record<Exclude<LogRange, "all" | "today" | "quarter">, number> = { "7d": 7, "30d": 30 };

function rangeStart(range: LogRange, now: number): number {
  if (range === "all") return 0;
  if (range === "today") {
    const d = new Date(now + 3_600_000); // Lagos midnight
    d.setUTCHours(0, 0, 0, 0);
    return d.getTime() - 3_600_000;
  }
  if (range === "quarter") {
    const d = new Date(now);
    return Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1) - 3_600_000;
  }
  return now - RANGE_DAYS[range] * DAY;
}

export const moderationService = {
  async getStats(): Promise<ModerationStats> {
    if (!isMockMode) return apiRequest<ModerationStats>("/moderation/stats");
    await delay(200);
    const now = Date.now();
    const unresolved = reportStore.filter((r) => r.status !== "resolved");
    const needsHuman =
      crisisStore.filter((s) => s.status === "needs_human").length +
      unresolved.filter((r) => r.priority === "high" && r.assigneeId === null).length;
    return {
      openReports: unresolved.length,
      openChange: 4,
      needsHuman,
      needsHumanChange: 1,
      medianMinutes: 41,
      medianFasterBy: 12,
      actionsThisWeek: logStore.filter((e) => now - new Date(e.at).getTime() < 7 * DAY).length + 22,
      actionsChange: 7,
      reportsBadge: reportStore.filter((r) => inScope(r, "all", now)).length,
      crisisBadge: crisisStore.length,
      anonBadge: anonStore.filter((p) => p.status === "waiting").length,
    };
  },

  async listReports(f: ReportFilters): Promise<ReportList> {
    if (!isMockMode) return apiRequest<ReportList>("/moderation/reports", { query: { ...f } });
    await delay();
    const now = Date.now();
    const q = f.search.trim().toLowerCase();
    const scoped = reportStore.filter((r) => inScope(r, f.scope, now));
    const searched = q
      ? scoped.filter((r) => [r.id, r.excerpt, r.place, r.author.name, r.author.handle ?? ""].some((v) => v.toLowerCase().includes(q)))
      : scoped;
    // Each facet's counts ignore its own filter, so the menu shows what you'd get by switching.
    const by = (skip: "kind" | "reason" | "priority") =>
      searched.filter(
        (r) =>
          (skip === "kind" || f.kind === "all" || r.kind === f.kind) &&
          (skip === "reason" || f.reason === "all" || r.reason === f.reason) &&
          (skip === "priority" || f.priority === "all" || r.priority === f.priority)
      );
    const filtered = by("kind").filter((r) => f.kind === "all" || r.kind === f.kind);
    const sorted = [...filtered].sort((a, b) => b.raisedAt.localeCompare(a.raisedAt));
    const totalPages = Math.max(1, Math.ceil(sorted.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      items: sorted.slice((page - 1) * f.pageSize, page * f.pageSize).map(withRecord),
      page,
      pageSize: f.pageSize,
      totalItems: sorted.length,
      totalPages,
      scopeCounts: {
        all: reportStore.filter((r) => inScope(r, "all", now)).length,
        unassigned: reportStore.filter((r) => inScope(r, "unassigned", now)).length,
        mine: reportStore.filter((r) => inScope(r, "mine", now)).length,
        resolved: reportStore.filter((r) => inScope(r, "resolved", now)).length,
      },
      kindCounts: tally(by("kind"), (r) => r.kind, KINDS),
      reasonCounts: tally(by("reason"), (r) => r.reason, REASONS),
      priorityCounts: tally(by("priority"), (r) => r.priority, PRIORITIES),
      openByAssignee: reportStore.reduce<Record<string, number>>((acc, r) => {
        if (r.status !== "resolved" && r.assigneeId) acc[r.assigneeId] = (acc[r.assigneeId] ?? 0) + 1;
        return acc;
      }, {}),
      now,
    };
  },

  async getReport(id: string): Promise<Report & { now: number }> {
    if (!isMockMode) return apiRequest(`/moderation/reports/${id}`);
    await delay(200);
    return { ...findReport(id), now: Date.now() };
  },

  async updateReport(id: string, patch: { priority?: Priority; assigneeId?: string | null }): Promise<Report> {
    if (!isMockMode) return apiRequest<Report>(`/moderation/reports/${id}`, { method: "PATCH", body: patch });
    await delay(200);
    const r = findReport(id);
    if (patch.priority && patch.priority !== r.priority) {
      r.history.unshift(stamp(`Priority set to ${patch.priority[0]?.toUpperCase()}${patch.priority.slice(1)} by you`));
      r.priority = patch.priority;
    }
    if (patch.assigneeId && patch.assigneeId !== ME_ID && !CURRENT_ADMIN.superAdmin)
      throw new ApiError(403, "Only a super admin can assign reports to someone else.");
    if (patch.assigneeId !== undefined && patch.assigneeId !== r.assigneeId) {
      r.assigneeId = patch.assigneeId;
      r.history.unshift(stamp(patch.assigneeId ? `Assigned to ${meName(patch.assigneeId)}` : "Unassigned"));
      if (r.status === "open" && patch.assigneeId) r.status = "in_review";
    }
    return { ...r };
  },

  async assignToMe(ids: string[]): Promise<number> {
    return moderationService.assignTo(ids, ME_ID);
  },

  /** Hand open cases to an admin. Only super admins may pick someone other than themselves. */
  async assignTo(ids: string[], assigneeId: string): Promise<number> {
    if (!isMockMode) return apiRequest<number>("/moderation/reports/assign", { method: "POST", body: { ids, assigneeId } });
    await delay();
    if (assigneeId !== ME_ID && !CURRENT_ADMIN.superAdmin) throw new ApiError(403, "Only a super admin can assign reports to someone else.");
    if (!moderator(assigneeId)) throw new ApiError(404, "That admin doesn’t exist.");
    let n = 0;
    for (const id of ids) {
      const r = findReport(id);
      if (r.status === "resolved" || r.assigneeId === assigneeId) continue;
      r.assigneeId = assigneeId;
      if (r.status === "open") r.status = "in_review";
      r.history.unshift(stamp(assigneeId === ME_ID ? "Assigned to you" : `Assigned to ${moderator(assigneeId)?.short} by you`));
      n += 1;
    }
    return n;
  },

  /** Warn / suspend / ban / remove / dismiss. Every action resolves the case and is logged. */
  async actOnReport(id: string, input: ReportActionInput): Promise<{ report: Report; entry: LogEntry }> {
    if (!isMockMode) return apiRequest(`/moderation/reports/${id}/actions`, { method: "POST", body: input });
    await delay(400);
    const r = findReport(id);
    if (r.status === "resolved") throw new ApiError(409, "This case is already resolved.");
    const days = input.hours ? Math.round(input.hours / 24) : 0;
    const length = input.hours ? (input.hours < 48 ? `${input.hours} hours` : `${days} days`) : "";
    const reason = input.why.replace(" · ", ", ");
    const map = {
      warned: { action: "warn" as LogAction, subject: r.author.name, outcome: r.prior.filter((p) => p.kind === "warned").length ? "Further warning" : "First warning", label: "Member warned" },
      suspended: { action: "suspend" as LogAction, subject: r.author.name, outcome: length, label: `Member suspended for ${length}` },
      banned: { action: "ban" as LogAction, subject: r.author.name, outcome: "Permanent", label: "Member banned" },
      removed: { action: "remove" as LogAction, subject: `${r.place} · ${r.author.name}`, outcome: `${r.kind === "post" ? "Post" : "Content"} deleted`, label: "Content removed" },
      dismissed: { action: "dismiss" as LogAction, subject: r.id, outcome: "No action needed", label: "Report dismissed" },
    }[input.action];
    const entry = log({ action: map.action, subject: map.subject, reason, outcome: map.outcome, ref: r.id, note: input.message });
    r.status = "resolved";
    r.outcome = input.action;
    if (!r.assigneeId) r.assigneeId = ME_ID;
    r.history.unshift(stamp(`${map.label} by you`, reason));
    if (input.action === "suspended" || input.action === "banned") {
      const m = memberStore.find((x) => x.id === r.author.memberId);
      if (m) m.status = "suspended";
    }
    return { report: { ...r }, entry };
  },

  /** Undo for a suspension: the suspension is lifted (a new log line), the case reopens. */
  async liftSuspension(id: string): Promise<Report> {
    if (!isMockMode) return apiRequest<Report>(`/moderation/reports/${id}/lift`, { method: "POST" });
    await delay(300);
    const r = findReport(id);
    log({ action: "lift", subject: r.author.name, reason: "Undone straight after", outcome: "Lifted", ref: r.id });
    r.status = "in_review";
    r.outcome = undefined;
    r.history.unshift(stamp("Suspension undone by you"));
    const m = memberStore.find((x) => x.id === r.author.memberId);
    if (m) m.status = "active";
    return { ...r };
  },

  async bulk(ids: string[], action: "dismissed" | "removed"): Promise<number> {
    let n = 0;
    for (const id of ids) {
      if (findReport(id).status === "resolved") continue;
      await moderationService.actOnReport(id, {
        action,
        why: action === "dismissed" ? "Nothing here breaks a rule" : "Removed in bulk",
        message: "",
      });
      n += 1;
    }
    return n;
  },

  /* ---------------- Anonymous queue ---------------- */

  async anonStats(): Promise<AnonStats> {
    if (!isMockMode) return apiRequest<AnonStats>("/moderation/anonymous/stats");
    await delay(200);
    const now = Date.now();
    const waiting = anonStore.filter((p) => p.status === "waiting");
    const week = (p: AnonPost) => p.decidedAt && now - new Date(p.decidedAt).getTime() < 7 * DAY;
    const oldest = waiting.reduce<number | null>((m, p) => {
      const mins = Math.round((now - new Date(p.submittedAt).getTime()) / 60_000);
      return m === null || mins > m ? mins : m;
    }, null);
    return {
      waiting: waiting.length,
      waitingChange: 2,
      oldestMinutes: oldest,
      approvedThisWeek: anonStore.filter((p) => p.status === "approved" && week(p)).length,
      approvedChange: 11,
      rejectedThisWeek: anonStore.filter((p) => p.status === "rejected" && week(p)).length,
      rejectedChange: 1,
      promiseHours: PROMISE_HOURS,
    };
  },

  async listAnon(f: AnonFilters): Promise<AnonList> {
    if (!isMockMode) return apiRequest<AnonList>("/moderation/anonymous", { query: { ...f } });
    await delay();
    const now = Date.now();
    const q = f.search.trim().toLowerCase();
    const [lo, hi] = WAIT_RANGE[f.wait];
    const matches = (p: AnonPost, skipSpace = false) => {
      const mins = (now - new Date(p.submittedAt).getTime()) / 60_000;
      return (
        (!q || [p.id, p.text].some((v) => v.toLowerCase().includes(q))) &&
        (skipSpace || !f.space || p.space === f.space) &&
        mins >= lo &&
        mins < hi &&
        (f.flag === "all" || (f.flag === "none" ? p.flag === null : p.flag === f.flag))
      );
    };
    const scoped = anonStore.filter((p) => inAnonScope(p, f.scope));
    const rows = scoped.filter((p) => matches(p)).sort((a, b) => (f.scope === "waiting" || f.scope === "flagged" ? b.submittedAt.localeCompare(a.submittedAt) : (b.decidedAt ?? "").localeCompare(a.decidedAt ?? "")));
    const spaceCounts: Record<string, number> = { "": 0 };
    for (const p of scoped.filter((x) => matches(x, true))) {
      spaceCounts[""] = (spaceCounts[""] ?? 0) + 1;
      spaceCounts[p.space] = (spaceCounts[p.space] ?? 0) + 1;
    }
    const totalPages = Math.max(1, Math.ceil(rows.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      items: rows.slice((page - 1) * f.pageSize, page * f.pageSize),
      page,
      pageSize: f.pageSize,
      totalItems: rows.length,
      totalPages,
      scopeCounts: {
        waiting: anonStore.filter((p) => inAnonScope(p, "waiting")).length,
        approved: anonStore.filter((p) => inAnonScope(p, "approved")).length,
        rejected: anonStore.filter((p) => inAnonScope(p, "rejected")).length,
        flagged: anonStore.filter((p) => inAnonScope(p, "flagged")).length,
      },
      spaceCounts,
      now,
    };
  },

  async getAnon(id: string): Promise<AnonReview> {
    if (!isMockMode) return apiRequest<AnonReview>(`/moderation/anonymous/${id}`);
    await delay(200);
    const p = findAnon(id);
    const queue = reviewQueue();
    const i = queue.findIndex((x) => x.id === id);
    return {
      ...p,
      position: i + 1,
      waitingTotal: queue.length,
      previousId: i > 0 ? queue[i - 1]!.id : null,
      // A decided post's "next" is the first one still waiting.
      nextId: i >= 0 ? (queue[i + 1]?.id ?? null) : (queue[0]?.id ?? null),
      now: Date.now(),
    };
  },

  /** The next post to review after this one is decided, or null when the queue is clear. */
  async nextAnon(afterId: string): Promise<string | null> {
    if (!isMockMode) return apiRequest<string | null>(`/moderation/anonymous/${afterId}/next`);
    const queue = reviewQueue().filter((p) => p.id !== afterId);
    return queue[0]?.id ?? null;
  },

  async approveAnon(ids: string[]): Promise<number> {
    if (!isMockMode) return apiRequest<number>("/moderation/anonymous/approve", { method: "POST", body: { ids } });
    await delay(350);
    let n = 0;
    for (const id of ids) {
      const p = findAnon(id);
      if (p.status !== "waiting") continue;
      p.status = "approved";
      p.decidedAt = new Date().toISOString();
      p.decidedById = ME_ID;
      log({ action: "approve", subject: p.id, reason: ids.length > 1 ? "Approved in bulk" : "Read and released", outcome: `Live in ${p.space}`, ref: p.id });
      n += 1;
    }
    return n;
  },

  async rejectAnon(ids: string[], reason: AnonRejectReason, note: string): Promise<number> {
    if (!isMockMode) return apiRequest<number>("/moderation/anonymous/reject", { method: "POST", body: { ids, reason, note } });
    await delay(350);
    let n = 0;
    for (const id of ids) {
      const p = findAnon(id);
      if (p.status !== "waiting") continue;
      p.status = "rejected";
      p.decidedAt = new Date().toISOString();
      p.decidedById = ME_ID;
      p.rejectReason = reason;
      p.rejectNote = note || undefined;
      log({ action: "reject", subject: p.id, reason: REJECT_REASON_LABEL[reason], outcome: "Not published, she was told why", ref: p.id, note: note || undefined });
      n += 1;
    }
    return n;
  },

  /** Sends the Settings › Safety support lines privately. Does not approve or reject. */
  async sendAnonResources(id: string): Promise<LogEntry> {
    if (!isMockMode) return apiRequest<LogEntry>(`/moderation/anonymous/${id}/resources`, { method: "POST" });
    await delay(300);
    const p = findAnon(id);
    p.resourcesSentAt = new Date().toISOString();
    return log({ action: "resources", subject: p.id, reason: "From the anonymous queue", outcome: "Sent privately", ref: p.id });
  },

  /** `mfaToken` proves a fresh authenticator check (`POST /auth/mfa/verify`); the mock doesn't check it. */
  async unmaskAnon(id: string, why: string, message: string, mfaToken: string): Promise<LogEntry> {
    if (!isMockMode)
      return apiRequest<LogEntry>(`/posts/${id}/unmask`, {
        method: "PATCH",
        body: { reason: UNMASK_REASON_CODE[why], justification: message, confirm: "UNMASK", mfaToken },
      });
    await delay(400);
    const p = findAnon(id);
    if (p.unmasked) throw new ApiError(409, "Already unmasked.");
    if (message.trim().length < UNMASK_MIN_JUSTIFICATION) throw new ApiError(422, "Write what made you decide.");
    p.unmasked = true;
    recordAudit({ area: "settings", icon: "unmask", title: "Unmasked an anonymous post", change: `${p.space} · ${p.id} · ${why.toLowerCase()}`, danger: true, detail: message });
    return log({ action: "unmask", subject: p.id, reason: `${why}, Ifedayo notified`, outcome: "Permanent, logged", ref: p.id, note: message });
  },

  /* ---------------- Crisis ---------------- */

  async listSignals(f: CrisisFilters): Promise<CrisisList> {
    if (!isMockMode) return apiRequest<CrisisList>("/moderation/signals", { query: { ...f } });
    await delay();
    const q = f.search.trim().toLowerCase();
    const searched = q ? crisisStore.filter((s) => [s.id, s.text, s.signal, s.space].some((v) => v.toLowerCase().includes(q))) : crisisStore;
    const counts = { all: searched.length } as Record<CrisisStatus | "all", number>;
    for (const k of ["needs_human", "checked_in", "closed"] as const) counts[k] = searched.filter((s) => s.status === k).length;
    return {
      items: searched.filter((s) => f.status === "all" || s.status === f.status).sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt)),
      counts,
      now: Date.now(),
    };
  },

  async getSignal(id: string): Promise<CrisisSignal & { now: number }> {
    if (!isMockMode) return apiRequest(`/moderation/signals/${id}`);
    await delay(200);
    return { ...findSignal(id), now: Date.now() };
  },

  async assignSignal(id: string, assigneeId: string | null): Promise<CrisisSignal> {
    if (!isMockMode) return apiRequest(`/moderation/signals/${id}`, { method: "PATCH", body: { assigneeId } });
    await delay(200);
    const s = findSignal(id);
    s.assigneeId = assigneeId;
    s.history.unshift(stamp(assigneeId ? `Assigned to ${meName(assigneeId)}` : "Unassigned"));
    return { ...s };
  },

  async actOnSignal(id: string, input: CrisisActionInput): Promise<{ signal: CrisisSignal; entry: LogEntry }> {
    if (!isMockMode) return apiRequest(`/moderation/signals/${id}/actions`, { method: "POST", body: input });
    await delay(400);
    const s = findSignal(id);
    s.lookedAtById = ME_ID;
    if (!s.assigneeId) s.assigneeId = ME_ID;
    let entry: LogEntry;
    switch (input.action) {
      case "checkin":
        entry = log({ action: "checkin", subject: s.id, reason: input.attachResources ? "With support resources" : "Message only", outcome: "Sent privately", ref: s.id, note: input.message });
        s.history.unshift(stamp("Check-in sent by you", input.attachResources ? "with support resources" : undefined));
        break;
      case "resources":
        entry = log({ action: "resources", subject: s.id, reason: "Nigeria, United Kingdom, inside DANG", outcome: "Sent privately", ref: s.id });
        s.history.unshift(stamp("Support resources sent by you"));
        break;
      case "checked_in":
        entry = log({ action: "checked_in", subject: s.id, reason: "A person has read this and acted", outcome: "Checked in", ref: s.id });
        s.status = "checked_in";
        s.history.unshift(stamp("Marked as checked in by you"));
        break;
      case "escalate":
        entry = log({ action: "escalate", subject: s.id, reason: input.why, outcome: "Sent to Ifedayo", ref: s.id, note: input.message });
        s.assigneeId = FOUNDER_ID;
        s.history.unshift(stamp("Escalated to Ifedayo by you", input.why));
        break;
      case "unmask":
        if (s.unmasked) throw new ApiError(409, "Already unmasked.");
        entry = log({ action: "unmask", subject: s.id, reason: `${input.why}, Ifedayo notified`, outcome: "Permanent, logged", ref: s.id, note: input.message });
        s.unmasked = true;
        s.history.unshift(stamp("Unmasked by you", input.why));
        // Unmasks also land in the Settings audit log, under Safety, marked sensitive.
        recordAudit({ area: "settings", icon: "unmask", title: "Unmasked an anonymous post", change: `${s.space} · case ${s.id} · ${input.why.toLowerCase()}`, danger: true, detail: input.message || undefined });
        break;
    }
    return { signal: { ...s }, entry };
  },

  /* ---------------- Log ---------------- */

  async listLog(f: LogFilters): Promise<LogList> {
    if (!isMockMode) return apiRequest<LogList>("/moderation/log", { query: { ...f } });
    await delay();
    const now = Date.now();
    const q = f.search.trim().toLowerCase();
    const start = rangeStart(f.range, now);
    const base = logStore.filter(
      (e) =>
        new Date(e.at).getTime() >= start &&
        (!q || [e.id, e.subject, e.reason, e.outcome, e.ref ?? "", moderator(e.moderatorId)?.name ?? ""].some((v) => v.toLowerCase().includes(q)))
    );
    const byMod = base.filter((e) => !f.moderatorId || e.moderatorId === f.moderatorId);
    const byGroup = base.filter((e) => f.group === "all" || ACTION_GROUP[e.action] === f.group);
    const groupCounts = { all: byMod.length } as LogList["groupCounts"];
    for (const g of ["warnings", "suspensions", "bans", "removed", "dismissed", "unmasks"] as const)
      groupCounts[g] = byMod.filter((e) => ACTION_GROUP[e.action] === g).length;
    const moderatorCounts: Record<string, number> = { "": byGroup.length };
    for (const e of byGroup) moderatorCounts[e.moderatorId] = (moderatorCounts[e.moderatorId] ?? 0) + 1;
    const items = byMod.filter((e) => f.group === "all" || ACTION_GROUP[e.action] === f.group).sort((a, b) => b.at.localeCompare(a.at));
    const totalPages = Math.max(1, Math.ceil(items.length / f.pageSize));
    const page = Math.min(f.page, totalPages);
    return {
      items: items.slice((page - 1) * f.pageSize, page * f.pageSize),
      page,
      pageSize: f.pageSize,
      totalItems: items.length,
      totalPages,
      groupCounts,
      moderatorCounts,
      now,
    };
  },

  async getLogEntry(id: string): Promise<LogEntry> {
    if (!isMockMode) return apiRequest<LogEntry>(`/moderation/log/${id}`);
    await delay(150);
    const e = logStore.find((x) => x.id === id);
    if (!e) throw new ApiError(404, "Entry not found");
    return e;
  },

  /** All entries matching the filters, for Export log. */
  async exportLog(f: Omit<LogFilters, "page" | "pageSize">): Promise<LogEntry[]> {
    const list = await moderationService.listLog({ ...f, page: 1, pageSize: 100_000 });
    return list.items;
  },
};
