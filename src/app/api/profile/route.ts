import { requireUser } from '@/server/auth'
import { route } from '@/server/http'
import { saveProfile } from '@/server/profiles'
import { parseBody } from '@/server/validate'
import { profileInputSchema } from '@/shared/api/profiles'

// PUT /api/profile  ProfileInput → Profile. Always the caller's own profile (the id comes from the session).
export const PUT = route(async (req) => {
  const user = await requireUser(req)
  const input = await parseBody(req, profileInputSchema)
  return saveProfile(user.id, input)
})
