import { test, expect, type APIRequestContext } from '@playwright/test'
import type { Me, Profile, Skill } from '../../src/shared/api/profiles'
import { api, expectError } from '../helpers/api'
import { createTestUser } from '../helpers/users'

async function listSkills(client: APIRequestContext): Promise<Skill[]> {
  const res = await client.get('/api/skills')
  expect(res.status(), (await res.text()).slice(0, 300)).toBe(200)
  return (await res.json()) as Skill[]
}

function skillNamed(skills: Skill[], name: string): Skill {
  const skill = skills.find((s) => s.name === name)
  if (!skill) throw new Error(`seed has no skill named ${name}`)
  return skill
}

test('new user has no profile', async () => {
  const user = await createTestUser('NoProfile')
  const res = await (await api(user)).get('/api/me')
  expect(res.status()).toBe(200)
  const me = (await res.json()) as Me
  expect(me.user.id).toBe(user.id)
  expect(me.profile).toBeNull()
  // Contract: a user without a saved profile is 404 to others.
  const viewer = await createTestUser('Looker')
  await expectError(await (await api(viewer)).get(`/api/profiles/${user.id}`), 404, 'not_found')
})

test('save and read profile', async () => {
  const owner = await createTestUser('Saver')
  const other = await createTestUser('Viewer')
  const client = await api(owner)
  const skills = await listSkills(client)
  const node = skillNamed(skills, 'Node')
  const postgres = skillNamed(skills, 'Postgres')

  const put = await client.put('/api/profile', {
    data: {
      displayName: owner.displayName,
      school: 'Western University',
      githubUrl: 'https://github.com/example',
      portfolioUrl: '',
      bio: 'Backend person.',
      skillIds: [node.id, postgres.id],
    },
  })
  expect(put.status(), (await put.text()).slice(0, 300)).toBe(200)
  const saved = (await put.json()) as Profile
  expect(saved.id).toBe(owner.id)
  expect(saved.displayName).toBe(owner.displayName)
  expect(saved.portfolioUrl).toBeNull() // '' is stored as null
  expect(saved.skills.map((s) => s.name).sort()).toEqual(['Node', 'Postgres'])

  const me = (await (await client.get('/api/me')).json()) as Me
  expect(me.profile).not.toBeNull()
  expect(me.profile!.school).toBe('Western University')
  expect(me.profile!.githubUrl).toBe('https://github.com/example')
  expect(me.profile!.skills.map((s) => s.name).sort()).toEqual(['Node', 'Postgres'])
  expect(me.profile!.skills.every((s) => s.roleName === 'Backend')).toBe(true)

  const seen = await (await api(other)).get(`/api/profiles/${owner.id}`)
  expect(seen.status()).toBe(200)
  const viewed = (await seen.json()) as Profile
  expect(viewed.id).toBe(owner.id)
  expect(viewed.displayName).toBe(owner.displayName)
  expect(viewed.skills.map((s) => s.name).sort()).toEqual(['Node', 'Postgres'])

  // Saving again replaces the skills rather than adding to them.
  const again = await client.put('/api/profile', { data: { displayName: owner.displayName, skillIds: [node.id] } })
  expect(again.status()).toBe(200)
  expect(((await again.json()) as Profile).skills.map((s) => s.name)).toEqual(['Node'])
})

test('profile validation', async () => {
  const user = await createTestUser('Invalid')
  const client = await api(user)
  const skills = await listSkills(client)
  const postgres = skillNamed(skills, 'Postgres')
  const base = { displayName: user.displayName, skillIds: [postgres.id] }

  await expectError(await client.put('/api/profile', { data: { ...base, displayName: '' } }), 400, 'invalid')
  await expectError(await client.put('/api/profile', { data: { ...base, displayName: '   ' } }), 400, 'invalid')
  await expectError(
    await client.put('/api/profile', { data: { ...base, githubUrl: 'javascript:alert(1)' } }),
    400,
    'invalid',
  )
  // Unknown skill ids: one inside the smallint range, one outside it (must still be 400, never 500).
  await expectError(await client.put('/api/profile', { data: { ...base, skillIds: [32000] } }), 400, 'invalid')
  await expectError(await client.put('/api/profile', { data: { ...base, skillIds: [999999] } }), 400, 'invalid')
  expect(skills.length).toBeGreaterThanOrEqual(21)
  const tooMany = skills.slice(0, 21).map((s) => s.id)
  await expectError(await client.put('/api/profile', { data: { ...base, skillIds: tooMany } }), 400, 'invalid')

  // Nothing was saved by the rejected requests.
  const me = (await (await client.get('/api/me')).json()) as Me
  expect(me.profile).toBeNull()
})

test('profiles need sign-in', async () => {
  const user = await createTestUser('Target')
  const anon = await api(null)
  await expectError(await anon.put('/api/profile', { data: { displayName: 'Nobody', skillIds: [] } }), 401, 'unauthorized')
  await expectError(await anon.get(`/api/profiles/${user.id}`), 401, 'unauthorized')
})

test('skills list grouped by role', async () => {
  const user = await createTestUser('Skills')
  const skills = await listSkills(await api(user))
  expect(skills).toContainEqual(expect.objectContaining({ name: 'Postgres', roleName: 'Backend' }))
  expect(skills).toContainEqual(expect.objectContaining({ name: 'React', roleName: 'Frontend' }))
  expect(skills).toContainEqual(expect.objectContaining({ name: 'Figma', roleName: 'Design' }))
})
