// Shared API contract: error shape used by every route. Imported by the server, the frontend and the tests.

export type ErrorCode =
  | 'unauthorized' | 'forbidden' | 'not_found' | 'invalid' | 'read_only'   // 401, 403, 404, 400, 403
  | 'team_full' | 'role_filled' | 'already_on_team' | 'duplicate_pending'
  | 'not_attending' | 'not_pending' | 'on_team_for_hackathon'              // all 409
  | 'profile_required'                                                      // 409: save a profile first (F2)

export type ApiErrorBody = { error: { code: ErrorCode; message: string } }

/** HTTP status sent with each error code. */
export const ERROR_STATUS: Record<ErrorCode, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  invalid: 400,
  read_only: 403,
  team_full: 409,
  role_filled: 409,
  already_on_team: 409,
  duplicate_pending: 409,
  not_attending: 409,
  not_pending: 409,
  on_team_for_hackathon: 409,
  profile_required: 409,
}

/** Signed-in user as established by the server (`requireUser()`). */
export type AuthUser = { id: string; email: string }

// GET /api/health → { ok: true }            (no auth)
export type HealthResponse = { ok: true }
// GET /api/me → { user: AuthUser }          (401 when signed out; F1 adds `profile`, see profiles.ts)
