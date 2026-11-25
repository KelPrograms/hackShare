import 'server-only'
import { z } from 'zod'
import type { AuthUser } from '@/shared/api/core'
import type { Me, Profile, ProfileData, Role, Skill } from '@/shared/api/profiles'
import { sql } from './db'
import { ApiError } from './http'

type ProfileRow = Omit<Profile, 'skills'>

const isUuid = (id: string) => z.uuid().safeParse(id).success

/** All skills with their role, ordered by role name then skill name. */
export async function listSkills(): Promise<Skill[]> {
  return sql<Skill[]>`
    select s.id::int as id, s.name, s.role_id::int as role_id, r.name as role_name
    from skills s join roles r on r.id = s.role_id
    order by r.name, s.name`
}

export async function listRoles(): Promise<Role[]> {
  return sql<Role[]>`select id::int as id, name from roles order by name`
}

/** A person's profile with skills, or null if they haven't made one (or the id isn't a uuid). */
export async function getProfile(id: string): Promise<Profile | null> {
  if (!isUuid(id)) return null
  const [row] = await sql<ProfileRow[]>`
    select id, display_name, school, github_url, portfolio_url, bio
    from profiles where id = ${id}`
  if (!row) return null
  const skills = await sql<Skill[]>`
    select s.id::int as id, s.name, s.role_id::int as role_id, r.name as role_name
    from profile_skills ps
    join skills s on s.id = ps.skill_id
    join roles r on r.id = s.role_id
    where ps.profile_id = ${id}
    order by r.name, s.name`
  return { ...row, skills }
}

export async function getMe(user: AuthUser): Promise<Me> {
  return { user: { id: user.id, email: user.email }, profile: await getProfile(user.id) }
}

/** Creates or replaces the caller's own profile and replaces their skills, all in one transaction. */
export async function saveProfile(userId: string, input: ProfileData): Promise<Profile> {
  await sql.begin(async (tx) => {
    if (input.skillIds.length > 0) {
      // Compare as bigint so an id beyond smallint's range is "unknown" (400), not a database error (500).
      const [{ found }] = await tx<{ found: number }[]>`
        select count(*)::int as found from skills where id::bigint = any(${input.skillIds}::bigint[])`
      if (found !== input.skillIds.length) throw new ApiError('invalid', 'skillIds: Unknown skill')
    }

    await tx`
      insert into profiles (id, display_name, school, github_url, portfolio_url, bio)
      values (${userId}, ${input.displayName}, ${input.school}, ${input.githubUrl}, ${input.portfolioUrl}, ${input.bio})
      on conflict (id) do update set
        display_name = excluded.display_name,
        school = excluded.school,
        github_url = excluded.github_url,
        portfolio_url = excluded.portfolio_url,
        bio = excluded.bio,
        updated_at = now()`

    await tx`delete from profile_skills where profile_id = ${userId}`
    if (input.skillIds.length > 0) {
      await tx`
        insert into profile_skills (profile_id, skill_id)
        select ${userId}, unnest(${input.skillIds}::int[])::smallint`
    }
  })

  const profile = await getProfile(userId)
  if (!profile) throw new Error('profile missing right after saving it')
  return profile
}
