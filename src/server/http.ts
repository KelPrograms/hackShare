import 'server-only'
import { ERROR_STATUS, type ApiErrorBody, type ErrorCode } from '@/shared/api/core'

/** An expected failure with a known code; route() turns it into `{ error: { code, message } }`. */
export class ApiError extends Error {
  constructor(public code: ErrorCode, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

export type RouteContext = { params: Promise<Record<string, string>> }

type RouteOptions = {
  /** Status for a non-null result. Defaults to 200; use 201 for POSTs that create something. */
  status?: number
}

export function errorResponse(code: ErrorCode, message: string): Response {
  const body: ApiErrorBody = { error: { code, message } }
  return Response.json(body, { status: ERROR_STATUS[code] })
}

/**
 * Wraps a route handler: the handler returns data (or null for 204 No Content) and may throw ApiError.
 * Unexpected errors are logged and answered with a generic 500 so internals never leak to the client.
 */
export function route<T>(
  handler: (req: Request, ctx: RouteContext) => Promise<T>,
  options: RouteOptions = {},
): (req: Request, ctx: RouteContext) => Promise<Response> {
  return async (req, ctx) => {
    try {
      const result = await handler(req, ctx)
      if (result === null || result === undefined) return new Response(null, { status: 204 })
      return Response.json(result, { status: options.status ?? 200 })
    } catch (err) {
      if (err instanceof ApiError) return errorResponse(err.code, err.message)
      console.error('[api] unexpected error', req.method, new URL(req.url).pathname, err)
      const body: ApiErrorBody = { error: { code: 'invalid', message: 'Something went wrong' } }
      return Response.json(body, { status: 500 })
    }
  }
}
