import { expect } from '@playwright/test'
import type { Profile, Skill } from '../../src/shared/api/profiles'
import { api } from './api'
import type { TestUser } from './users'

let skillCache: Skill[] | null = null

/** All seeded skills (cached per worker; the list is fixed seed data). */
export async function allSkills(user: TestUser): Promise<Skill[]> {
  if (!skillCache) {
    const res = await (await api(user)).get('/api/skills')
    expect(res.status(), 'GET /api/skills').toBe(200)
    skillCache = (await res.json()) as Skill[]
  }
  return skillCache
}

/** Saves a profile for the user with the given skills (by name), e.g. saveProfile(u, ['Node', 'Postgres']). */
export async function saveProfile(user: TestUser, skillNames: string[] = []): Promise<Profile> {
  const skills = await allSkills(user)
  const skillIds = skillNames.map((name) => {
    const skill = skills.find((s) => s.name === name)
    if (!skill) throw new Error(`seed has no skill named ${name}`)
    return skill.id
  })
  const res = await (await api(user)).put('/api/profile', { data: { displayName: user.displayName, skillIds } })
  expect(res.status(), `PUT /api/profile: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return (await res.json()) as Profile
}
