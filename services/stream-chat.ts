import type { Attachment, ChatAuthor, ChatMessage, Reaction } from "@/features/inner-circle/types";
import { ApiError } from "./core/api-error";
import type { ChatConnection } from "./contracts/inner-circle.contract";
import { isObj, num, str } from "./contracts/moderation.contract";

/**
 * A small client for Stream Chat's REST API, used with the credentials from
 * `POST /admin/inner-circle/chat/connect`. There is no websocket: the screens refetch every few
 * seconds. Moderation (pin, delete, star) goes through the DANG API, not here.
 */

const BASE = "https://chat.stream-io-api.com";

/** Stream reaction types the mobile app uses, with the emoji shown here. Unknown types are shown as sent. */
const EMOJI: Record<string, string> = { like: "👍", love: "❤️", haha: "😂", wow: "😮", sad: "😢", smile: "😊", fire: "🔥", clap: "👏", pray: "🙏" };
const TYPE_OF: Record<string, string> = Object.fromEntries(Object.entries(EMOJI).map(([t, e]) => [e, t]));
export const reactionType = (emoji: string) => TYPE_OF[emoji] ?? emoji;

/** Stream credentials without a channel (the Messages screen picks channels itself). */
export type StreamCredentials = Pick<ChatConnection, "apiKey" | "userId" | "token">;

/** A raw Stream REST call, for what `streamChat` doesn't wrap. */
export const streamRequest = <T = unknown>(c: StreamCredentials, method: string, path: string, body?: unknown) => call<T>(c as ChatConnection, method, path, body);

async function call<T = unknown>(c: ChatConnection, method: string, path: string, body?: unknown | FormData): Promise<T> {
  const url = new URL(BASE + path);
  url.searchParams.set("api_key", c.apiKey);
  url.searchParams.set("user_id", c.userId);
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        Authorization: c.token,
        "stream-auth-type": "jwt",
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
      },
      body: isForm ? (body as FormData) : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can’t reach the chat service. Check your connection.");
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, str(json, "message") ?? "The chat service refused that.");
  return json as T;
}

const channel = (c: ChatConnection) => `/channels/${encodeURIComponent(c.channelType)}/${encodeURIComponent(c.channelId)}`;

function toAuthor(u: unknown): ChatAuthor {
  const role = (str(u, "role", "channel_role") ?? "").toLowerCase();
  return {
    id: str(u, "id") ?? "",
    name: str(u, "name", "displayName") ?? "A member",
    avatarUrl: str(u, "image", "avatarUrl"),
    isAdmin: /admin|moderator/.test(role),
  };
}

export function toChatMessage(m: unknown): ChatMessage {
  const atts = Array.isArray(isObj(m) ? m.attachments : null) ? (m as { attachments: unknown[] }).attachments : [];
  const image = atts.find((a) => str(a, "type") === "image");
  const attachments: Attachment[] = atts
    .filter((a) => a !== image)
    .map((a, i) => {
      const link = str(a, "og_scrape_url", "title_link");
      return {
        id: `${str(m, "id")}-a${i}`,
        kind: link ? "link" : str(a, "type") === "image" ? "image" : "file",
        label: str(a, "title", "fallback", "name") ?? link ?? "Attachment",
        url: link ?? str(a, "asset_url", "image_url"),
      };
    });
  const counts = isObj(m) && isObj(m.reaction_counts) ? m.reaction_counts : {};
  const own = new Set((isObj(m) && Array.isArray(m.own_reactions) ? m.own_reactions : []).map((r) => str(r, "type")));
  const reactions: Reaction[] = Object.entries(counts)
    .map(([type, n]) => ({ type, emoji: EMOJI[type] ?? type, count: typeof n === "number" ? n : (num(n) ?? 0), mine: own.has(type) }))
    .filter((r) => r.count > 0);
  return {
    id: str(m, "id") ?? "",
    author: toAuthor(isObj(m) ? m.user : undefined),
    body: str(m, "text") ?? "",
    at: str(m, "created_at") ?? new Date(0).toISOString(),
    imageUrl: image ? str(image, "image_url", "thumb_url", "asset_url") : undefined,
    attachments,
    reactions,
    pinned: isObj(m) && m.pinned === true,
    deleted: str(m, "type") === "deleted" || Boolean(str(m, "deleted_at")),
  };
}

export interface ChannelState {
  messages: ChatMessage[];
  watchers: number;
  members: number;
}

async function dataUrlToBlob(url: string) {
  return fetch(url).then((r) => r.blob());
}

export const streamChat = {
  /** The latest messages, oldest first (system messages left out). */
  async query(c: ChatConnection, limit = 100): Promise<ChannelState> {
    const res = await call(c, "POST", `${channel(c)}/query`, { state: true, watch: false, presence: false, messages: { limit } });
    const list = isObj(res) && Array.isArray(res.messages) ? res.messages : [];
    return {
      messages: list.filter((m) => str(m, "type") !== "system").map(toChatMessage),
      watchers: num(res, "watcher_count") ?? 0,
      members: num(res, "channel.member_count") ?? (isObj(res) && Array.isArray(res.members) ? res.members.length : 0),
    };
  },

  async send(c: ChatConnection, input: { body: string; imageUrl?: string; attachments?: Attachment[] }): Promise<void> {
    const attachments: Record<string, string>[] = [];
    if (input.imageUrl) {
      const form = new FormData();
      form.append("file", await dataUrlToBlob(input.imageUrl), "image");
      const up = await call(c, "POST", `${channel(c)}/image`, form);
      const url = str(up, "file");
      if (url) attachments.push({ type: "image", image_url: url });
    }
    for (const a of input.attachments ?? []) {
      if (!a.url) continue;
      if (a.url.startsWith("data:") || a.url.startsWith("blob:")) {
        const form = new FormData();
        form.append("file", await dataUrlToBlob(a.url), a.label);
        const up = await call(c, "POST", `${channel(c)}/file`, form);
        const url = str(up, "file");
        if (url) attachments.push({ type: "file", asset_url: url, title: a.label });
      } else attachments.push({ type: "file", asset_url: a.url, title: a.label });
    }
    await call(c, "POST", `${channel(c)}/message`, { message: { text: input.body.trim(), attachments } });
  },

  async react(c: ChatConnection, messageId: string, emoji: string, on: boolean): Promise<void> {
    const type = reactionType(emoji);
    if (on) await call(c, "POST", `/messages/${encodeURIComponent(messageId)}/reaction`, { reaction: { type }, enforce_unique: false });
    else await call(c, "DELETE", `/messages/${encodeURIComponent(messageId)}/reaction/${encodeURIComponent(type)}`);
  },
};
