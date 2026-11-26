import 'server-only'
import { z } from 'zod'
import { ApiError } from './http'

function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0]
  if (!issue) return 'Invalid input'
  const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : ''
  return `${path}${issue.message}`
}

/** Validates a value against a schema; throws ApiError('invalid', first issue message). */
export function parseWith<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new ApiError('invalid', firstIssue(result.error))
  return result.data
}

/** Reads the JSON body and validates it. Malformed JSON is also a 400 'invalid'. */
export async function parseBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    throw new ApiError('invalid', 'Request body must be valid JSON')
  }
  return parseWith(schema, body)
}

/** Like parseBody, but an empty body counts as {} (for POSTs whose fields are all optional). */
export async function parseOptionalBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const text = await req.text()
  if (text.trim() === '') return parseWith(schema, {})
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new ApiError('invalid', 'Request body must be valid JSON')
  }
  return parseWith(schema, body)
}

/** Validates the URL query string (all values arrive as strings; use z.coerce for numbers). */
export function parseQuery<T>(req: Request, schema: z.ZodType<T>): T {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries())
  return parseWith(schema, params)
}

/** Validates dynamic route params, e.g. `{ id }` from /api/teams/[id]. */
export async function parseParams<T>(
  ctx: { params: Promise<Record<string, string>> },
  schema: z.ZodType<T>,
): Promise<T> {
  return parseWith(schema, await ctx.params)
}

/** A uuid path parameter. A malformed id is reported as not found, like an id that doesn't exist. */
export async function parseIdParam(ctx: { params: Promise<Record<string, string>> }): Promise<string> {
  const { id } = await ctx.params
  const result = z.uuid().safeParse(id)
  if (!result.success) throw new ApiError('not_found', 'Not found')
  return result.data
}
