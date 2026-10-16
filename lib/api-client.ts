export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** When no API URL is configured the services fall back to typed mock data. */
export const API_BASE_URL: string = process.env.NEXT_PUBLIC_API_URL ?? '';
export const isMockMode: boolean = API_BASE_URL === '';

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  query?: Readonly<Record<string, QueryValue>>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Minimal typed fetch wrapper. The generic is the *expected* response shape — validate with
 * Zod at the call-site if the backend contract is not yet trusted.
 * Auth (Bearer JWT, spec §1.2) will be attached here once the auth module lands.
 */
export async function apiRequest<TResponse>(
  path: string,
  { method = 'GET', query, body, signal }: RequestOptions = {},
): Promise<TResponse> {
  const url = new URL(path, API_BASE_URL);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
    }
  }

  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (!response.ok) throw new ApiError(response.status, await response.text());
  return (await response.json()) as TResponse;
}
