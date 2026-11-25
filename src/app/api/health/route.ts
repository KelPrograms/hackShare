import type { HealthResponse } from '@/shared/api/core'

// GET /api/health → { ok: true }. Public; used by tests to check the server is up.
export async function GET(): Promise<Response> {
  const body: HealthResponse = { ok: true }
  return Response.json(body)
}
