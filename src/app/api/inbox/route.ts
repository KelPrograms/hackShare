import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { getInbox } from '@/server/joinRequests'

// GET /api/inbox → Inbox (incoming: pending, waiting on me; outgoing: what I started, any status).
export const GET = route(async (req) => {
  const user = await requireUser(req)
  return getInbox(user.id)
})
