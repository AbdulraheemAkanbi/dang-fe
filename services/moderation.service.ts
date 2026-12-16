import type {
  AnonFilters,
  AnonList,
  AnonRejectReason,
  AnonReview,
  AnonStats,
  AnonWait,
  CrisisActionInput,
  CrisisFilters,
  CrisisList,
  CrisisSignal,
  CrisisStatus,
  LogEntry,
  LogFilters,
  LogList,
  ModerationStats,
  Moderator,
  Priority,
  Report,
  ReportActionInput,
  ReportFilters,
  ReportList,
} from "@/features/moderation/types";
import {
  actionResultSchema,
  ANON_FLAG_CODE,
  ANON_REJECT_CODE,
  anonWaitingSchema,
  assigneesSchema,
  caseListSchema,
  caseSchema,
  KIND_CODE,
  LOG_GROUP_CODE,
  logEntrySchema,
  logListSchema,
  num,
  PRIORITY_CODE,
  reviewListSchema,
  reviewPostSchema,
  signalListSchema,
  signalSchema,
  statsSchema,
  type SuspendDuration,
} from "./contracts/moderation.contract";
import {
  PROMISE_HOURS,
  REASON_LABEL,
  UNMASK_REASON_CODE,
} from "@/features/moderation/data/labels";
import { z } from "zod";
import { http, type DownloadedFile } from "./core/http-client";
import { readAllPages } from "./core/paging";

/**
 * `/admin/moderation/*`: report cases, the post approval queue (Anonymous tab), crisis signals
 * and the action log. Methods keep the shapes the moderation screens already use.
 */

const enc = encodeURIComponent;
const HOURS_TO_DURATION: Record<number, SuspendDuration> = {
  24: "H24",
  168: "D7",
  720: "D30",
};
const WAIT_CODE: Record<Exclude<AnonWait, "any">, string> = {
  under1h: "under_1h",
  "1to3h": "1h_to_3h",
  "3to6h": "3h_to_6h",
  over6h: "over_6h",
};

/** The reason filter sends the label members pick (Settings › Safety › Report reasons). */
const REASON_QUERY = REASON_LABEL;

/** Bulk endpoints answer with a count under one of several names, or nothing. */
const countSchema = z
  .unknown()
  .transform((v) =>
    num(
      v,
      "count",
      "updated",
      "affected",
      "approved",
      "rejected",
      "processed",
      "succeeded"
    )
  );
const counted = (n: number | undefined, fallback: number) => n ?? fallback;

function reviewQuery(
  f: Pick<AnonFilters, "scope" | "search" | "space" | "wait" | "flag">
) {
  return {
    tab: f.scope,
    anonymous: true,
    q: f.search.trim() || undefined,
    spaceId: f.space || undefined,
    waiting: f.wait === "any" ? undefined : WAIT_CODE[f.wait],
    flag: f.flag === "all" ? undefined : ANON_FLAG_CODE[f.flag],
  };
}

function logQuery(f: Omit<LogFilters, "page" | "pageSize">) {
  return {
    q: f.search.trim() || undefined,
    group: f.group === "all" ? undefined : LOG_GROUP_CODE[f.group],
    adminId: f.moderatorId || undefined,
    range: f.range,
  };
}

const SIGNAL_TABS: CrisisStatus[] = ["needs_human", "checked_in", "closed"];

export const moderationService = {
  /* ---------------- People ---------------- */

  /** Moderators, Admins and the Owner who can take a case, lightest load first. */
  assignees(signal?: AbortSignal): Promise<Moderator[]> {
    return http.get("/admin/moderation/assignees", {
      signal,
      schema: assigneesSchema,
    });
  },

  /* ---------------- Stats ---------------- */

  async getStats(): Promise<ModerationStats> {
    const [stats, anonBadge] = await Promise.all([
      http.get("/admin/moderation/stats", { schema: statsSchema }),
      http
        .get("/admin/dashboard/needs-attention", { schema: anonWaitingSchema })
        .catch(() => 0),
    ]);
    return { ...stats, anonBadge };
  },

  /* ---------------- Report cases ---------------- */

  async listReports(f: ReportFilters): Promise<ReportList> {
    const list = await http.get("/admin/moderation/cases", {
      query: {
        tab: f.scope,
        q: f.search.trim() || undefined,
        kind: f.kind === "all" ? undefined : KIND_CODE[f.kind],
        priority: f.priority === "all" ? undefined : PRIORITY_CODE[f.priority],
        reason: f.reason === "all" ? undefined : REASON_QUERY[f.reason],
        page: f.page,
        pageSize: f.pageSize,
      },
      schema: caseListSchema,
    });
    return { ...list, openByAssignee: {}, now: Date.now() };
  },

  async getReport(id: string): Promise<Report & { now: number }> {
    const r = await http.get(`/admin/moderation/cases/${enc(id)}`, {
      schema: caseSchema,
    });
    return { ...r, now: Date.now() };
  },

  /** Priority or assignee (`null` unassigns). Only the Owner may assign someone else. */
  async updateReport(
    id: string,
    patch: { priority?: Priority; assigneeId?: string | null }
  ): Promise<void> {
    await http.patch(`/admin/moderation/cases/${enc(id)}`, {
      body: {
        priority: patch.priority ? PRIORITY_CODE[patch.priority] : undefined,
        assigneeId: patch.assigneeId,
      },
    });
  },

  async assignToMe(ids: string[]): Promise<number> {
    const n = await http.post("/admin/moderation/cases/bulk", {
      body: { caseIds: ids, action: "ASSIGN_TO_ME" },
      schema: countSchema,
    });
    return counted(n, ids.length);
  },

  /** Hand cases to someone else (Owner only): one PATCH per case. */
  async assignTo(ids: string[], assigneeId: string): Promise<number> {
    const results = await Promise.allSettled(
      ids.map((id) => moderationService.updateReport(id, { assigneeId }))
    );
    const failed = results.find(
      (r): r is PromiseRejectedResult => r.status === "rejected"
    );
    const done = results.filter((r) => r.status === "fulfilled").length;
    if (!done && failed) throw failed.reason;
    return done;
  },

  /** Warn / suspend / ban / remove / dismiss. Each closes the case and writes a log line. */
  async actOnReport(
    id: string,
    input: ReportActionInput
  ): Promise<{ entryId: string | null }> {
    const path = `/admin/moderation/cases/${enc(id)}`;
    const message = input.message.trim() || undefined;
    // `reason` must be a Settings › Safety reason id; the moderator's own words go in the internal note.
    const base = { reason: input.reasonId ?? input.why, memberMessage: message, internalNote: input.why.slice(0, 1000) || undefined };
    switch (input.action) {
      case "warned":
        return http.post(`${path}/warn`, {
          body: base,
          schema: actionResultSchema,
        });
      case "suspended": {
        const hours = input.hours ?? 24;
        const duration = HOURS_TO_DURATION[hours] ?? "CUSTOM";
        const endsAt =
          duration === "CUSTOM"
            ? new Date(Date.now() + hours * 3_600_000).toISOString()
            : undefined;
        return http.post(`${path}/suspend`, {
          body: { ...base, duration, endsAt },
          schema: actionResultSchema,
        });
      }
      case "banned":
        return http.post(`${path}/ban`, {
          body: { ...base, confirm: "BAN" },
          schema: actionResultSchema,
        });
      case "removed":
        return http.post(`${path}/remove-content`, {
          body: { ...base, alsoWarn: input.alsoWarn ?? false },
          schema: actionResultSchema,
        });
      case "dismissed":
        // Dismiss takes only a note for the log; the reason the moderator picked leads it.
        return http.post(`${path}/dismiss`, {
          body: {
            note: [input.why, message]
              .filter(Boolean)
              .join(" · ")
              .slice(0, 1000),
          },
          schema: actionResultSchema,
        });
    }
  },

  /** Undo for a suspension: lifts it on the member (the case itself stays resolved). */
  async liftSuspension(memberId: string): Promise<void> {
    await http.post(`/admin/members/${enc(memberId)}/lift-suspension`);
  },

  /** Remove content needs a Settings › Safety reason id; dismiss only takes a note. */
  async bulk(ids: string[], action: "dismissed" | "removed", reasonId?: string): Promise<number> {
    const n = await http.post("/admin/moderation/cases/bulk", {
      body:
        action === "dismissed"
          ? {
              caseIds: ids,
              action: "DISMISS",
              note: "Nothing here breaks a rule",
            }
          : {
              caseIds: ids,
              action: "REMOVE_CONTENT",
              reason: reasonId,
              note: "Removed in bulk",
            },
      schema: countSchema,
    });
    return counted(n, ids.length);
  },

  /* ---------------- Post approval queue (Anonymous tab) ---------------- */

  async anonStats(): Promise<AnonStats> {
    const page = await http.get("/admin/moderation/review", {
      query: { tab: "waiting", anonymous: true, page: 1, pageSize: 1 },
      schema: reviewListSchema,
    });
    return { ...page.stats, promiseHours: PROMISE_HOURS };
  },

  async listAnon(f: AnonFilters): Promise<AnonList> {
    const page = await http.get("/admin/moderation/review", {
      query: { ...reviewQuery(f), page: f.page, pageSize: f.pageSize },
      schema: reviewListSchema,
    });
    return {
      items: page.items,
      page: page.page,
      pageSize: page.pageSize,
      totalItems: page.totalItems,
      totalPages: page.totalPages,
      scopeCounts: page.scopeCounts,
      spaceCounts: page.spaceCounts,
      spaces: page.spaces,
      now: Date.now(),
    };
  },

  async getAnon(id: string): Promise<AnonReview> {
    const p = await http.get(`/admin/moderation/review/${enc(id)}`, {
      query: { tab: "waiting", anonymous: true },
      schema: reviewPostSchema,
    });
    return { ...p, now: Date.now() };
  },

  /** The next waiting post after this one, or null when the queue is clear. */
  async nextAnon(afterId: string): Promise<string | null> {
    try {
      const p = await moderationService.getAnon(afterId);
      if (p.nextId) return p.nextId;
    } catch {
      // The post may have left the queue; fall back to the head of the queue.
    }
    const head = await http.get("/admin/moderation/review", {
      query: { tab: "waiting", anonymous: true, page: 1, pageSize: 2 },
      schema: reviewListSchema,
    });
    return head.items.find((p) => p.id !== afterId)?.id ?? null;
  },

  async approveAnon(ids: string[]): Promise<number> {
    const n = await http.post("/admin/moderation/review/approve", {
      body: { postIds: ids },
      schema: countSchema,
    });
    return counted(n, ids.length);
  },

  async rejectAnon(
    ids: string[],
    reason: AnonRejectReason,
    note: string
  ): Promise<number> {
    const n = await http.post("/admin/moderation/review/reject", {
      body: {
        postIds: ids,
        reason: ANON_REJECT_CODE[reason],
        note: note.trim() || undefined,
      },
      schema: countSchema,
    });
    return counted(n, ids.length);
  },

  /** Sends the Settings › Safety support lines privately. Doesn't approve or reject. 409 if sent in the last 10 minutes. */
  async sendAnonResources(id: string): Promise<void> {
    await http.post(`/admin/moderation/review/${enc(id)}/resources`);
  },

  /** `mfaToken` comes from `POST /auth/mfa/verify` just before this call. */
  async unmaskAnon(
    id: string,
    why: string,
    justification: string,
    mfaToken: string
  ): Promise<{ entryId: string | null }> {
    return http.patch(`/posts/${enc(id)}/unmask`, {
      body: {
        reason: UNMASK_REASON_CODE[why],
        justification: justification.trim(),
        confirm: "UNMASK",
        mfaToken,
      },
      schema: actionResultSchema,
    });
  },

  /* ---------------- Crisis signals ---------------- */

  /** "Everything" has no tab of its own on the API, so it reads all three and merges them. */
  async listSignals(f: CrisisFilters): Promise<CrisisList> {
    const q = f.search.trim() || undefined;
    const tabs = f.status === "all" ? SIGNAL_TABS : [f.status];
    const pages = await Promise.all(
      // The Crisis tab has no pager: read every page of each tab (100 a page).
      tabs.map((tab) =>
        readAllPages((page) =>
        http.get("/admin/moderation/crisis", {
          query: { tab, q, page, pageSize: 100 },
          schema: signalListSchema,
        })
      ).then(({ first, items }) => ({ tab, p: { ...first, items } }))
      )
    );
    const counts = {
      needs_human: 0,
      checked_in: 0,
      closed: 0,
      ...pages[0]?.p.counts,
    } as Record<CrisisStatus, number>;
    // A tab we fetched knows its own size even if the response carried no counts.
    for (const { tab, p } of pages)
      if (!p.counts[tab]) counts[tab] = Math.max(counts[tab], p.items.length);
    const items = pages
      .flatMap(({ tab, p }) =>
        p.items.map(
          (s): CrisisSignal => (f.status === "all" ? { ...s, status: tab } : s)
        )
      )
      .sort((a, b) => b.flaggedAt.localeCompare(a.flaggedAt));
    return {
      items,
      counts: {
        ...counts,
        all: counts.needs_human + counts.checked_in + counts.closed,
      },
      now: Date.now(),
    };
  },

  async getSignal(id: string): Promise<CrisisSignal & { now: number }> {
    const s = await http.get(`/admin/moderation/crisis/${enc(id)}`, {
      schema: signalSchema,
    });
    return { ...s, now: Date.now() };
  },

  async assignSignal(id: string, assigneeId: string | null): Promise<void> {
    await http.patch(`/admin/moderation/crisis/${enc(id)}/assignee`, {
      body: { assigneeId },
    });
  },

  async actOnSignal(
    id: string,
    input: CrisisActionInput
  ): Promise<{ entryId: string | null }> {
    const path = `/admin/moderation/crisis/${enc(id)}`;
    switch (input.action) {
      case "checkin":
        return http.post(`${path}/check-in`, {
          body: {
            message: input.message.trim() || undefined,
            attachResources: input.attachResources,
          },
          schema: actionResultSchema,
        });
      case "resources":
        return http.post(`${path}/resources`, { schema: actionResultSchema });
      case "checked_in":
        return http.post(`${path}/checked-in`, { schema: actionResultSchema });
      case "close":
        return http.post(`${path}/close`, {
          body: { note: input.note.trim() || undefined },
          schema: actionResultSchema,
        });
      case "escalate":
        return http.post(`${path}/escalate`, {
          body: {
            note: [input.why, input.message.trim()]
              .filter(Boolean)
              .join(" · ")
              .slice(0, 1000),
          },
          schema: actionResultSchema,
        });
      case "unmask":
        return http.post(`${path}/unmask`, {
          body: {
            reason: UNMASK_REASON_CODE[input.why],
            justification: input.message.trim(),
            confirm: "UNMASK",
            mfaToken: input.mfaToken,
          },
          schema: actionResultSchema,
        });
    }
  },

  /* ---------------- Action log ---------------- */

  async listLog(f: LogFilters): Promise<LogList> {
    const page = await http.get("/admin/moderation/log", {
      query: { ...logQuery(f), page: f.page, pageSize: f.pageSize },
      schema: logListSchema,
    });
    return { ...page, now: Date.now() };
  },

  getLogEntry(id: string): Promise<LogEntry> {
    return http.get(`/admin/moderation/log/${enc(id)}`, {
      schema: logEntrySchema,
    });
  },

  /** The server's CSV of every entry matching the filters (max 5,000 rows; the export is audited). */
  exportLog(f: Omit<LogFilters, "page" | "pageSize">): Promise<DownloadedFile> {
    return http.download("/admin/moderation/log/export", {
      query: logQuery(f),
    });
  },
};
