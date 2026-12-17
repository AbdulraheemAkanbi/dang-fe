import { z } from "zod";
import type { Conversation, ConversationKind, ConversationSummary, Participant, SendInput } from "@/features/messages/types";
import { ROLE_NAME } from "@/features/settings/roles";
import { ApiError } from "./core/api-error";
import { http } from "./core/http-client";
import { tokenStore } from "./core/token-store";
import { joinTicketSchema } from "./contracts/inner-circle.contract";
import { isObj, num, rows, str } from "./contracts/moderation.contract";
import type { SettingsAdmin } from "./contracts/settings.contract";
import { settingsService } from "./settings.service";
import { streamChat, streamRequest, toChatMessage, type StreamCredentials } from "./stream-chat";

/**
 * Direct messages (topbar Messages). They live on Stream: `POST /chat/token` gives this person's
 * Stream credentials, `POST /chat/dm/{userId}` starts or resumes a 1:1 chat, and everything else
 * (list, read, send, react, mute) is Stream's REST API. Only 1:1 chats are shown here: groups and
 * the Inner Circle have their own screens. A conversation id is Stream's `cid` (`messaging:<id>`).
 */

const tokenSchema = z.unknown().transform((v): StreamCredentials => ({
  apiKey: str(v, "apiKey", "key") ?? "",
  userId: str(v, "userId", "user.id") ?? "",
  token: str(v, "token", "userToken") ?? "",
}));

/** One token per signed-in session; asked again after a sign-in change or a refusal. */
let cached: { access: string; creds: Promise<StreamCredentials> } | null = null;
function credentials(): Promise<StreamCredentials> {
  const access = tokenStore.get()?.accessToken ?? "";
  if (!cached || cached.access !== access) {
    const creds = http.post("/chat/token", { schema: tokenSchema }).then((c) => {
      if (!c.apiKey || !c.token) throw new ApiError(0, "Chat isn’t set up for this account.");
      return c;
    });
    creds.catch(() => (cached = null));
    cached = { access, creds };
  }
  return cached.creds;
}

async function withChat<T>(fn: (c: StreamCredentials) => Promise<T>): Promise<T> {
  try {
    return await fn(await credentials());
  } catch (e) {
    if (!(e instanceof ApiError) || (e.status !== 401 && e.status !== 403)) throw e;
    cached = null; // Stream tokens can expire: ask once more
    return fn(await credentials());
  }
}

const split = (cid: string) => {
  const i = cid.indexOf(":");
  return i > 0 ? { type: cid.slice(0, i), id: cid.slice(i + 1) } : { type: "messaging", id: cid };
};
const channelPath = (cid: string) => {
  const { type, id } = split(cid);
  return `/channels/${encodeURIComponent(type)}/${encodeURIComponent(id)}`;
};
const conn = (c: StreamCredentials, cid: string) => ({ ...c, channelType: split(cid).type, channelId: split(cid).id });

/** Admins by user id, to tell team chats from member chats. Moderators can't read the list: then everyone is a member. */
let teamCache: Promise<Map<string, SettingsAdmin>> | null = null;
function team(): Promise<Map<string, SettingsAdmin>> {
  teamCache ??= settingsService
    .admins({ page: 1, pageSize: 100 })
    .then((p) => new Map(p.items.map((a) => [a.id, a])))
    .catch(() => {
      teamCache = null;
      return new Map<string, SettingsAdmin>();
    });
  return teamCache;
}

function person(user: unknown, admins: Map<string, SettingsAdmin>): Participant & { kind: ConversationKind } {
  const id = str(user, "id") ?? "";
  const admin = admins.get(id);
  return {
    id,
    kind: admin ? "team" : "member",
    name: str(user, "name", "displayName") ?? admin?.name ?? "A member",
    avatarUrl: str(user, "image", "avatarUrl") ?? admin?.avatarUrl,
    subtitle: admin ? (ROLE_NAME[admin.role as keyof typeof ROLE_NAME] ?? "Team") : "Member",
    memberId: admin ? undefined : id,
  };
}

/** The other person in a 1:1 channel, or null for groups. */
function other(ch: unknown, me: string): unknown {
  const members = rows(ch, "members");
  if (members.length !== 2) return null;
  const them = members.find((m) => str(m, "user_id", "user.id") !== me);
  return isObj(them) ? them.user : null;
}

const unreadOf = (ch: unknown, me: string) => num(rows(ch, "read").find((r) => str(r, "user.id") === me), "unread_messages") ?? 0;

function preview(m: unknown): string {
  if (!m) return "No messages yet";
  const text = str(m, "text");
  if (text) return text;
  const atts = rows(m, "attachments");
  if (atts.some((a) => str(a, "type") === "image")) return "Sent a photo";
  return atts.length ? `Sent ${str(atts[0], "title", "fallback") ?? "a file"}` : "";
}

async function mutedCids(c: StreamCredentials): Promise<Set<string>> {
  const res = await streamRequest(c, "POST", "/channels", {
    filter_conditions: { members: { $in: [c.userId] }, member_count: 2, muted: true },
    limit: 30,
    state: false,
    watch: false,
    presence: false,
  });
  return new Set(rows(res, "channels").map((x) => str(x, "channel.cid") ?? ""));
}

async function summaries(): Promise<ConversationSummary[]> {
  return withChat(async (c) => {
    const [res, muted, admins] = await Promise.all([
      streamRequest(c, "POST", "/channels", {
        filter_conditions: { members: { $in: [c.userId] }, member_count: 2 },
        sort: [{ field: "last_message_at", direction: -1 }],
        limit: 30,
        message_limit: 1,
        state: true,
        watch: false,
        presence: false,
      }),
      mutedCids(c).catch(() => new Set<string>()),
      team(),
    ]);
    return rows(res, "channels").flatMap((ch): ConversationSummary[] => {
      const user = other(ch, c.userId);
      if (!user) return [];
      const cid = str(ch, "channel.cid") ?? "";
      const last = rows(ch, "messages").at(-1);
      const p = person(user, admins);
      return [
        {
          id: cid,
          kind: p.kind,
          with: p,
          preview: preview(last),
          lastAt: str(last, "created_at") ?? str(ch, "channel.last_message_at", "channel.created_at") ?? new Date(0).toISOString(),
          lastFromMe: str(last, "user.id") === c.userId,
          unread: unreadOf(ch, c.userId),
          muted: muted.has(cid),
        },
      ];
    });
  });
}

const dmSchema = z.unknown().transform((v) => {
  const o = isObj(v) && isObj(v.data) ? v.data : v;
  const cid = str(o, "cid", "channel.cid", "channelCid");
  if (cid) return cid;
  const id = str(o, "channelId", "channel.id", "id");
  if (!id) throw new ApiError(0, "The chat didn’t open. Please try again.");
  return `${str(o, "channelType", "channel.type", "type") ?? "messaging"}:${id}`;
});

const TIER: Record<string, string> = { FREE: "Free", BABY: "Dang Baby", BOSS: "Dang Boss", LEADER: "Dang Leader", INNER_CIRCLE: "Inner Circle" };
const tierName = (t: string | undefined) => (t ? (TIER[t.toUpperCase()] ?? t) : undefined);

export const messagesService = {
  async list(search: string, kind: ConversationKind | "all" | "unread"): Promise<ConversationSummary[]> {
    const q = search.trim().toLowerCase();
    return (await summaries())
      .filter((s) => (kind === "all" ? true : kind === "unread" ? s.unread > 0 : s.kind === kind))
      .filter((s) => !q || s.with.name.toLowerCase().includes(q) || s.preview.toLowerCase().includes(q));
  },

  /** Topbar badge: unread in chats that aren't muted. */
  async unreadCount(): Promise<number> {
    return (await summaries()).filter((s) => !s.muted).reduce((n, s) => n + s.unread, 0);
  },

  /** The chat and its latest 100 messages, oldest first. */
  async get(id: string): Promise<Conversation> {
    return withChat(async (c) => {
      const [res, muted, admins] = await Promise.all([
        streamRequest(c, "POST", `${channelPath(id)}/query`, { state: true, watch: false, presence: false, messages: { limit: 100 } }),
        mutedCids(c).catch(() => new Set<string>()),
        team(),
      ]);
      const user = other(res, c.userId);
      if (!user) throw new ApiError(404, "That conversation isn’t a direct message.");
      const p = person(user, admins);
      return {
        id,
        kind: p.kind,
        with: p,
        meId: c.userId,
        messages: rows(res, "messages")
          .filter((m) => str(m, "type") !== "system")
          .map(toChatMessage),
        unread: unreadOf(res, c.userId),
        muted: muted.has(id),
      };
    });
  },

  markRead: (id: string) => withChat((c) => streamRequest(c, "POST", `${channelPath(id)}/read`, {})).then(() => undefined),

  send: (id: string, input: SendInput) => withChat((c) => streamChat.send(conn(c, id), input)),

  react: (id: string, messageId: string, emoji: string, on: boolean) => withChat((c) => streamChat.react(conn(c, id), messageId, emoji, on)),

  /** Muted chats don't count towards the badge. */
  setMuted: (id: string, muted: boolean) =>
    withChat((c) => streamRequest(c, "POST", muted ? "/moderation/mute/channel" : "/moderation/unmute/channel", { channel_cids: [id] })).then(() => undefined),

  /** People to start a chat with: the team, then members matching the search (`/admin/members`). */
  async directory(search: string): Promise<Array<Participant & { kind: ConversationKind }>> {
    const q = search.trim().toLowerCase();
    const me = (await credentials().catch(() => null))?.userId;
    const [admins, members] = await Promise.all([
      team(),
      http
        .get("/admin/members", { query: { page: 1, pageSize: 25, q: q || undefined }, schema: z.unknown() })
        .then((v) => rows(v, "items", "data"))
        .catch(() => [] as unknown[]),
    ]);
    const staff = [...admins.values()]
      .filter((a) => a.id !== me && (!q || a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)))
      .map((a) => person({ id: a.id, name: a.name, image: a.avatarUrl }, admins));
    const people = members
      .map((m) => {
        const id = str(m, "userId", "user.id", "id") ?? "";
        return {
          id,
          kind: "member" as const,
          name: str(m, "displayName", "name", "user.displayName", "fullName") ?? "A member",
          avatarUrl: str(m, "avatarUrl", "user.avatarUrl"),
          subtitle: [str(m, "handle", "user.handle")?.replace(/^@?/, "@"), tierName(str(m, "tier", "plan"))].filter(Boolean).join(" · ") || "Member",
          memberId: id,
        };
      })
      .filter((m) => m.id && m.id !== me && !admins.has(m.id));
    return [...staff, ...people];
  },

  /**
   * A Daily audio/video call for this chat: starts one (the other person is told), or joins the one
   * already running. Resolves to the room link with this person's token.
   */
  async call(id: string): Promise<{ url: string }> {
    const path = `/chat/${encodeURIComponent(split(id).id)}/call`;
    let t;
    try {
      t = await http.post(path, { schema: joinTicketSchema });
    } catch (e) {
      if (!(e instanceof ApiError) || (e.status !== 409 && e.status !== 400)) throw e;
      t = await http.post(`${path}/join`, { schema: joinTicketSchema });
    }
    if (!t.url) throw new ApiError(0, "The call didn’t start. Please try again.");
    const url = new URL(t.url);
    if (t.token) url.searchParams.set("t", t.token);
    return { url: url.toString() };
  },

  /** Starts or resumes the 1:1 chat with that person (their user id); returns its id. */
  open: (_kind: ConversationKind, personId: string) => http.post(`/chat/dm/${encodeURIComponent(personId)}`, { schema: dmSchema }),
};

