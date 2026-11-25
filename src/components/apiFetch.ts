import type { ApiErrorBody } from '@/shared/api/core'

/** Thrown by apiFetch when the server answers with `{ error: { code, message } }`. */
export class ApiClientError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

/**
 * Calls one of our API routes from the browser. The sign-in cookie goes along automatically (same origin).
 * Returns the parsed JSON (or null for 204) and throws ApiClientError with the server's message on failure.
 */
export async function apiFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? 'GET',
    headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  if (res.status === 204) return null as T
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = (data as ApiErrorBody | null)?.error
    throw new ApiClientError(err?.code ?? 'unknown', err?.message ?? `Request failed (${res.status})`, res.status)
  }
  return data as T
}
