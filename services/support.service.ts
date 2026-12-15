import type { Attachment, SavedReply, SupportStats, Ticket, TicketFilters, TicketList, TicketOutcome, TicketPriority } from "@/features/communications/types";
import { http } from "./core/http-client";
import {
  agentsSchema,
  attachmentLinkSchema,
  OUTCOME_CODE,
  PRIORITY_CODE,
  savedRepliesSchema,
  supportStatsSchema,
  ticketListSchema,
  ticketSchema,
} from "./contracts/support.contract";
import { uploadsService } from "./uploads.service";

/** `/admin/support/*`: tickets, replies and notes, assignees and saved replies. */

const BASE = "/admin/support";
const enc = encodeURIComponent;

export const supportService = {
  stats: (): Promise<SupportStats> => http.get(`${BASE}/overview`, { schema: supportStatsSchema }),
  assignees: () => http.get(`${BASE}/assignees`, { schema: agentsSchema }),

  /** all = updated in the last 7 days; unassigned and mine are open; resolved is every closed ticket. */
  async list(f: TicketFilters): Promise<TicketList> {
    const res = await http.get(`${BASE}/tickets`, {
      query: {
        tab: f.scope,
        q: f.search.trim() || undefined,
        priority: f.priority === "all" ? undefined : PRIORITY_CODE[f.priority],
        categoryId: f.categoryId || undefined,
        assigneeId: f.assigneeId || undefined,
        overdue: f.overdue || undefined,
        page: f.page,
        pageSize: f.pageSize,
      },
      schema: ticketListSchema,
    });
    return { ...res, now: Date.now() };
  },

  async get(id: string): Promise<Ticket & { now: number }> {
    const t = await http.get(`${BASE}/tickets/${enc(id)}`, { schema: ticketSchema });
    return { ...t, now: Date.now() };
  },

  /** `assigneeId: null` unassigns. */
  update: (id: string, patch: { priority?: TicketPriority; categoryId?: string; assigneeId?: string | null }) =>
    http.patch(`${BASE}/tickets/${enc(id)}`, {
      body: { priority: patch.priority ? PRIORITY_CODE[patch.priority] : undefined, categoryId: patch.categoryId, assigneeId: patch.assigneeId },
    }),

  assignToMe: (id: string) => http.post(`${BASE}/tickets/${enc(id)}/assign-to-me`),

  /** A reply (member is notified) or an internal note. Files are uploaded first. */
  async reply(id: string, v: { body: string; internal: boolean; attachments: Attachment[]; resolve: boolean; outcome?: TicketOutcome }): Promise<void> {
    if (v.internal) return http.post(`${BASE}/tickets/${enc(id)}/notes`, { body: { body: v.body.trim() } });
    const attachmentUploadIds = await Promise.all(v.attachments.filter((a) => a.file).map((a) => uploadsService.upload(a.file!, "SUPPORT_ATTACHMENT")));
    await http.post(`${BASE}/tickets/${enc(id)}/messages`, {
      body: {
        body: v.body.trim(),
        attachmentUploadIds: attachmentUploadIds.length ? attachmentUploadIds : undefined,
        resolve: v.resolve || undefined,
        outcome: v.resolve ? OUTCOME_CODE[v.outcome ?? "fixed"] : undefined,
      },
    });
  },

  /** The member can reopen it by replying. */
  resolve: (id: string, message: string, outcome: TicketOutcome) =>
    http.post(`${BASE}/tickets/${enc(id)}/resolve`, { body: { message: message.trim() || undefined, outcome: OUTCOME_CODE[outcome] } }),

  /** A 15-minute link. */
  attachmentUrl: (id: string) => http.get(`${BASE}/attachments/${enc(id)}`, { schema: attachmentLinkSchema }),

  savedReplies: (): Promise<SavedReply[]> => http.get(`${BASE}/saved-replies`, { schema: savedRepliesSchema }),
  addSavedReply: (v: { title: string; body: string }) => http.post(`${BASE}/saved-replies`, { body: { title: v.title.trim(), body: v.body.trim() } }),
  updateSavedReply: (id: string, v: { title?: string; body?: string }) => http.patch(`${BASE}/saved-replies/${enc(id)}`, { body: v }),
  deleteSavedReply: (id: string) => http.delete(`${BASE}/saved-replies/${enc(id)}`),
};
