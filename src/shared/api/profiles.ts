// Profiles contract (Feature 1). Imported by the server, the frontend and the tests.
import { z } from 'zod'

export type Role = { id: number; name: string }
export type Skill = { id: number; name: string; roleId: number; roleName: string }
export type Profile = {
  id: string
  displayName: string
  school: string | null
  githubUrl: string | null
  portfolioUrl: string | null
  bio: string | null
  skills: Skill[] // ordered by role name, then skill name
}
export type ProfileInput = {
  displayName: string
  school?: string | null
  githubUrl?: string | null
  portfolioUrl?: string | null
  bio?: string | null
  skillIds: number[]
}
export type Me = { user: { id: string; email: string }; profile: Profile | null }

// Routes (all need sign-in except where noted; errors use ApiErrorBody from core.ts):
// GET /api/me              → Me                     (profile is null until the user saves one)
// PUT /api/profile         ProfileInput → Profile   (creates or replaces the caller's own profile and skills; 400 invalid)
// GET /api/profiles/:id    → Profile                (404 not_found if no profile; 401 signed out)
// GET /api/skills          → Skill[]                (ordered by role name, then skill name)
// GET /api/roles           → Role[]                 (ordered by name)
//
// Server reads (src/server/profiles.ts), for Server Components:
//   getMe(user: AuthUser): Promise<Me>
//   getProfile(id: string): Promise<Profile | null>
//   listSkills(): Promise<Skill[]>
//   listRoles(): Promise<Role[]>

export const PROFILE_LIMITS = {
  displayName: 60,
  school: 100,
  url: 300,
  bio: 500,
  skills: 20,
} as const

// Optional text: trimmed; an empty string is stored as null, so forms can send '' for "cleared".
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .nullish()
    .transform((v) => (v ? v : null))

const optionalUrl = z
  .string()
  .trim()
  .max(PROFILE_LIMITS.url, `Must be at most ${PROFILE_LIMITS.url} characters`)
  .refine((v) => v === '' || /^https?:\/\/[^\s]+$/i.test(v), 'Must start with http:// or https://')
  .nullish()
  .transform((v) => (v ? v : null))

/** Validates a ProfileInput. The server also checks that every skill id exists (400 invalid if not). */
export const profileInputSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Display name is required')
    .max(PROFILE_LIMITS.displayName, `Must be at most ${PROFILE_LIMITS.displayName} characters`),
  school: optionalText(PROFILE_LIMITS.school),
  githubUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  bio: optionalText(PROFILE_LIMITS.bio),
  skillIds: z
    .array(z.number().int().positive())
    .max(PROFILE_LIMITS.skills, `Pick at most ${PROFILE_LIMITS.skills} skills`)
    .refine((ids) => new Set(ids).size === ids.length, 'Skills must not repeat'),
})

/** What the server works with after validation (optional fields normalised to null). */
export type ProfileData = z.output<typeof profileInputSchema>
