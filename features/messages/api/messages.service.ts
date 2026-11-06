import { apiRequest, ApiError, isMockMode } from "@/lib/api-client";
import { createId } from "@/lib/id";
import { memberStore } from "@/features/members/data/mock";
import { adminStore } from "@/features/settings/data/mock";
import { conversationStore, ME, memberParticipant, teamParticipant } from "../data/mock";
import type { Conversation, ConversationKind, ConversationSummary, Participant, SendInput } from "../types";

const delay = (ms = 250): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function find(id: string): Conversation {
  const c = conversationStore.find((x) => x.id === id);
  if (!c) throw new ApiError(404, "Conversation not found");
  return c;
}

function summarise(c: Conversation): ConversationSummary {
  const last = c.messages.at(-1);
  const preview = last ? last.body || (last.imageUrl ? "Sent a photo" : last.attachments.length ? `Sent ${last.attachments[0]?.label}` : "") : "No messages yet";
  return { id: c.id, kind: c.kind, with: c.with, preview, lastAt: last?.at ?? new Date(0).toISOString(), lastFromMe: last?.author.id === ME.id, unread: c.unread, muted: c.muted };
}

export const messagesService = {
  async list(search: string, kind: ConversationKind | "all" | "unread"): Promise<ConversationSummary[]> {
    if (!isMockMode) return apiRequest<ConversationSummary[]>("/messages/conversations", { query: { search, kind } });
    await delay();
    const q = search.trim().toLowerCase();
    return conversationStore
      .filter((c) => (kind === "all" ? true : kind === "unread" ? c.unread > 0 : c.kind === kind))
      .filter((c) => !q || c.with.name.toLowerCase().includes(q) || c.messages.some((m) => m.body.toLowerCase().includes(q)))
      .map(summarise)
      .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  },

  async unreadCount(): Promise<number> {
    if (!isMockMode) return apiRequest<number>("/messages/unread");
    await delay(100);
    return conversationStore.filter((c) => !c.muted).reduce((n, c) => n + c.unread, 0);
  },

  async get(id: string): Promise<Conversation> {
    if (!isMockMode) return apiRequest<Conversation>(`/messages/conversations/${id}`);
    await delay(150);
    const c = find(id);
    return { ...c, messages: [...c.messages] };
  },

  async markRead(id: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/messages/conversations/${id}/read`, { method: "POST" });
    await delay(80);
    find(id).unread = 0;
  },

  async send(id: string, input: SendInput): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/messages/conversations/${id}/messages`, { method: "POST", body: input });
    await delay(300);
    const c = find(id);
    c.messages.push({ id: createId(), author: ME, body: input.body.trim(), at: new Date().toISOString(), imageUrl: input.imageUrl, attachments: input.attachments, reactions: [] });
  },

  async react(id: string, messageId: string, emoji: string): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/messages/conversations/${id}/messages/${messageId}/reactions`, { method: "POST", body: { emoji } });
    await delay(80);
    const m = find(id).messages.find((x) => x.id === messageId);
    if (!m) throw new ApiError(404, "Message not found");
    const r = m.reactions.find((x) => x.emoji === emoji);
    if (!r) m.reactions.push({ emoji, count: 1, mine: true });
    else if (r.mine) {
      r.count -= 1;
      r.mine = false;
      if (r.count <= 0) m.reactions.splice(m.reactions.indexOf(r), 1);
    } else {
      r.count += 1;
      r.mine = true;
    }
  },

  async setMuted(id: string, muted: boolean): Promise<void> {
    if (!isMockMode) return apiRequest<void>(`/messages/conversations/${id}`, { method: "PATCH", body: { muted } });
    await delay(150);
    find(id).muted = muted;
  },

  /** People you can start a conversation with (members and the admin team). */
  async directory(search: string): Promise<Array<Participant & { kind: ConversationKind }>> {
    if (!isMockMode) return apiRequest("/messages/people", { query: { search } });
    await delay(150);
    const q = search.trim().toLowerCase();
    const team = adminStore.map((a) => ({ ...teamParticipant(a.id)!, kind: "team" as const }));
    const members = memberStore.map((m) => ({ ...memberParticipant(m.id)!, kind: "member" as const }));
    return [...team, ...members].filter((p) => !q || p.name.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)).slice(0, 40);
  },

  /** Returns the existing conversation with that person, or opens a new one. */
  async open(kind: ConversationKind, personId: string): Promise<string> {
    if (!isMockMode) return apiRequest<string>("/messages/conversations", { method: "POST", body: { kind, personId } });
    await delay(150);
    const existing = conversationStore.find((c) => c.kind === kind && c.with.id === personId);
    if (existing) return existing.id;
    const p = kind === "team" ? teamParticipant(personId) : memberParticipant(personId);
    if (!p) throw new ApiError(404, "Person not found");
    const c: Conversation = { id: `c-${kind}-${p.id}`, kind, with: p, messages: [], unread: 0, muted: false };
    conversationStore.unshift(c);
    return c.id;
  },
};
