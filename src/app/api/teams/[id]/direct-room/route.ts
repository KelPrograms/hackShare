import { directRoomInputSchema } from '@/shared/api/chat'
import { requireUser } from '@/server/auth'
import { openDirectRoom } from '@/server/chat'
import { route } from '@/server/http'
import { parseIdParam, parseOptionalBody } from '@/server/validate'

// POST /api/teams/:id/direct-room { candidateId? } → { roomId } (get-or-create; the owner passes candidateId).
export const POST = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  const { candidateId } = await parseOptionalBody(req, directRoomInputSchema)
  return openDirectRoom(id, user.id, candidateId)
})
