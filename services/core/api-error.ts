/** Error body the DANG API returns for every failed request. */
export interface ApiErrorBody {
  statusCode: number;
  /** One message, or one per failed field on validation errors. */
  message: string | string[];
  /** HTTP reason phrase, e.g. "Bad Request". */
  error?: string;
  path?: string;
  timestamp?: string;
}

export interface ApiErrorOptions {
  /** Every message from the API (validation errors send several). */
  messages?: readonly string[];
  reason?: string;
  path?: string;
}

/** A failed API call. `message` is ready to show a person; `messages` keeps every line. */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: readonly string[];
  readonly reason?: string;
  readonly path?: string;

  constructor(status: number, message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.messages = options.messages ?? [message];
    this.reason = options.reason;
    this.path = options.path;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  /** Builds an error from a failed `Response`, whatever its body looks like. */
  static async fromResponse(response: Response): Promise<ApiError> {
    const text = await response.text().catch(() => "");
    const body = parseBody(text);
    if (!body) return new ApiError(response.status, text.trim() || fallbackMessage(response.status));
    const messages = (Array.isArray(body.message) ? body.message : [body.message]).filter(Boolean);
    return new ApiError(response.status, sentence(messages[0] ?? body.error ?? fallbackMessage(response.status)), {
      messages: messages.map(sentence),
      reason: body.error,
      path: body.path,
    });
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** Message to show for any thrown value. */
export function errorMessage(e: unknown, fallback = "Something went wrong. Please try again."): string {
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}

function parseBody(text: string): ApiErrorBody | null {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "object" && value !== null && "message" in value) return value as ApiErrorBody;
  } catch {
    // Not JSON (e.g. a gateway error page).
  }
  return null;
}

/** "email must be an email" -> "Email must be an email." */
function sentence(text: string): string {
  const t = text.trim();
  if (!t) return t;
  const capped = t[0]!.toUpperCase() + t.slice(1);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

function fallbackMessage(status: number): string {
  if (status === 0) return "Can’t reach the server. Check your connection and try again.";
  if (status === 401) return "Your session has ended. Please sign in again.";
  if (status === 403) return "You don’t have permission to do that.";
  if (status === 404) return "We couldn’t find that.";
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (status >= 500) return "The server had a problem. Please try again shortly.";
  return "Something went wrong. Please try again.";
}
