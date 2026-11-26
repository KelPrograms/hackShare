import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { closeJoinRequest } from '@/server/joinRequests'
import { parseIdParam } from '@/server/validate'

// POST /api/join-requests/:id/cancel → JoinRequest. Requests: the candidate; invites: team owner.
export const POST = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  return closeJoinRequest(id, user.id, 'cancel')
})
