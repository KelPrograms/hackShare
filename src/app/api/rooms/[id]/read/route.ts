import { requireUser } from '@/server/auth'
import { markRoomRead } from '@/server/chat'
import { route } from '@/server/http'
import { parseIdParam } from '@/server/validate'

// POST /api/rooms/:id/read → 204. Marks everything in the room as read for me.
export const POST = route(async (req, ctx) => {
  const user = await requireUser(req)
  const id = await parseIdParam(ctx)
  await markRoomRead(id, user.id)
})
