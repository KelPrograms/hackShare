import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { acceptJoinRequest } from '@/server/joinRequests'
import { parseIdParam } from '@/server/validate'

// POST /api/join-requests/:id/accept → JoinRequest. Requests: team owner; invites: the candidate.
export const POST = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  return acceptJoinRequest(id, user.id)
})
