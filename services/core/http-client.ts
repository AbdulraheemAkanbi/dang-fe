import type { z } from "zod";
import { env } from "@/config/env";
import { ApiError } from "./api-error";
import { tokenStore, type SessionTokens } from "./token-store";

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions<TSchema extends z.ZodType | undefined = undefined> {
  query?: Readonly<Record<string, QueryValue | readonly QueryValue[]>>;
  body?: unknown;
  signal?: AbortSignal;
  /** Sends the access token and refreshes it once on a 401. Default true. */
  auth?: boolean;
  /** Validates the response; the call resolves to the parsed value. Omit for empty responses. */
  schema?: TSchema;
  /**
   * Sends this access token instead of the admin session's, with no refresh. For one-off calls
   * made with another token, e.g. accepting an admin invite while signed in as a member.
   */
  token?: string;
}

type Result<TSchema> = TSchema extends z.ZodType ? z.infer<TSchema> : void;

/** Endpoint that trades a refresh token for a new pair. Admin refresh refuses member tokens. */
const REFRESH_PATH = "/admin/auth/refresh";

function buildUrl(path: string, query: RequestOptions["query"]): URL {
  const url = new URL(path, env.apiUrl);
  for (const [key, value] of Object.entries(query ?? {})) {
    const values = Array.isArray(value) ? value : [value];
    for (const v of values) if (v !== undefined && v !== null && v !== "") url.searchParams.append(key, String(v));
  }
  return url;
}

async function send(method: Method, url: URL, body: unknown, signal: AbortSignal | undefined, token?: string): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    return await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, "Can’t reach the server. Check your connection and try again.");
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError(response.status, "The server sent a response we couldn’t read.");
  }
}

/* ---------- Token refresh: one request at a time, shared by every caller that hit a 401 ---------- */

let refreshing: Promise<SessionTokens | null> | null = null;

function isTokens(value: unknown): value is SessionTokens {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.accessToken === "string" && typeof v.refreshToken === "string";
}

async function refreshTokens(): Promise<SessionTokens | null> {
  const current = tokenStore.get();
  if (!current) return null;
  const response = await send("POST", buildUrl(REFRESH_PATH, undefined), { refreshToken: current.refreshToken }, undefined);
  if (!response.ok) return null;
  const body = await readJson(response);
  if (!isTokens(body)) return null;
  const next = { accessToken: body.accessToken, refreshToken: body.refreshToken };
  tokenStore.update(next);
  return next;
}

/** Refreshes once even when several requests fail together. Signs out if the refresh fails. */
function refreshOnce(): Promise<SessionTokens | null> {
  refreshing ??= refreshTokens()
    .catch(() => null)
    .then((tokens) => {
      if (!tokens) tokenStore.clear();
      return tokens;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Sends the request with the session, refreshing once on a 401. Throws `ApiError` for any non-2xx. */
async function fetchOk(method: Method, path: string, url: URL, body: unknown, signal: AbortSignal | undefined, auth: boolean, token?: string): Promise<Response> {
  let response = await send(method, url, body, signal, token ?? (auth ? tokenStore.get()?.accessToken : undefined));

  if (response.status === 401 && auth && !token && tokenStore.hasSession()) {
    const tokens = await refreshOnce();
    if (tokens) response = await send(method, url, body, signal, tokens.accessToken);
  }

  if (!response.ok) {
    const error = await ApiError.fromResponse(response);
    // Dev-only trace: method, path, status and the API's message. Never bodies or tokens.
    if (process.env.NODE_ENV === "development") console.warn(`[api] ${method} ${path} → ${error.status}: ${error.messages.join(" | ")}`);
    throw error;
  }
  return response;
}

async function request<TSchema extends z.ZodType | undefined = undefined>(
  method: Method,
  path: string,
  options: RequestOptions<TSchema> = {},
): Promise<Result<TSchema>> {
  const { query, body, signal, auth = true, schema, token } = options;
  const response = await fetchOk(method, path, buildUrl(path, query), body, signal, auth, token);

  const json = await readJson(response);
  if (!schema) return undefined as Result<TSchema>;
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    if (process.env.NODE_ENV !== "production") console.error(`Unexpected response from ${method} ${path}`, parsed.error.issues, json);
    throw new ApiError(response.status, "The server sent a response we didn’t expect. Please try again.");
  }
  return parsed.data as Result<TSchema>;
}

export interface DownloadedFile {
  blob: Blob;
  /** From `Content-Disposition` when the API sends one. */
  fileName?: string;
}

/** For endpoints that return a file (CSV and the like) rather than JSON. */
async function download(path: string, options: Pick<RequestOptions, "query" | "signal"> = {}): Promise<DownloadedFile> {
  const response = await fetchOk("GET", path, buildUrl(path, options.query), undefined, options.signal, true);
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  return { blob: await response.blob(), fileName: match?.[1] ? decodeURIComponent(match[1]) : undefined };
}

/** Typed client for the DANG API. Every module service in `services/` goes through this. */
export const http = {
  get: <TSchema extends z.ZodType | undefined = undefined>(path: string, options?: Omit<RequestOptions<TSchema>, "body">) =>
    request("GET", path, options),
  post: <TSchema extends z.ZodType | undefined = undefined>(path: string, options?: RequestOptions<TSchema>) => request("POST", path, options),
  patch: <TSchema extends z.ZodType | undefined = undefined>(path: string, options?: RequestOptions<TSchema>) => request("PATCH", path, options),
  put: <TSchema extends z.ZodType | undefined = undefined>(path: string, options?: RequestOptions<TSchema>) => request("PUT", path, options),
  delete: <TSchema extends z.ZodType | undefined = undefined>(path: string, options?: RequestOptions<TSchema>) => request("DELETE", path, options),
  download,
};
