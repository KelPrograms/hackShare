import { requireUser } from '@/server/auth'
import { listRooms } from '@/server/chat'
import { route } from '@/server/http'

// GET /api/rooms → RoomSummary[] (rooms I'm in, most recent activity first).
export const GET = route(async (req) => {
  const user = await requireUser(req)
  return listRooms(user.id)
})
