import { env } from '@/config/env';
import { ApiError } from '@/services/core/api-error';

export { ApiError };

/**
 * Legacy client for feature services that still run on mock data. Modules move to `services/`
 * (typed, validated, authenticated) one at a time; these stay on mocks until `NEXT_PUBLIC_USE_MOCKS=false`.
 */
export const API_BASE_URL: string = env.apiUrl;
export const isMockMode: boolean = env.useMocks;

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

  if (!response.ok) throw await ApiError.fromResponse(response);
  return (await response.json()) as TResponse;
}
