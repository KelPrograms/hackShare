import { messageInputSchema, messagesQuerySchema } from '@/shared/api/chat'
import { requireUser } from '@/server/auth'
import { listMessages, postMessage } from '@/server/chat'
import { route } from '@/server/http'
import { parseBody, parseIdParam, parseQuery } from '@/server/validate'

// GET /api/rooms/:id/messages?before=<id>|after=<id>&limit=30 → Message[] (participants only).
export const GET = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  const query = parseQuery(req, messagesQuerySchema)
  return listMessages(id, user.id, query)
})

// POST /api/rooms/:id/messages { body } → Message (201). The body is trimmed; read-only rooms → 403 read_only.
export const POST = route(
  async (req, ctx) => {
    const user = await requireUser(req)
    const id = await parseIdParam(ctx)
    const { body } = await parseBody(req, messageInputSchema)
    return postMessage(id, user.id, body)
  },
  { status: 201 },
)
