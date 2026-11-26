import { test, expect } from '@playwright/test'
import type { Suggestion } from '../../src/shared/api/matching'
import { api, expectError } from '../helpers/api'
import { SHARED_HACKATHONS } from '../helpers/hackathons'
import { saveProfile } from '../helpers/profiles'
import { decide, invite, makeTeam, newAttendee, requestJoin } from '../helpers/teams'
import { createTestUser, type TestUser } from '../helpers/users'

// Other people (seed data, other tests) attend the same hackathons, so these tests only compare
// the order of their own users within the suggestion list.

async function suggestions(owner: TestUser, teamId: string): Promise<Suggestion[]> {
  const res = await (await api(owner)).get(`/api/teams/${teamId}/suggestions`)
  expect(res.status(), `GET suggestions: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return (await res.json()) as Suggestion[]
}

/** The suggestions for just these users, in the order the server returned them. */
function only(list: Suggestion[], users: TestUser[]): Suggestion[] {
  const ids = new Set(users.map((u) => u.id))
  return list.filter((s) => ids.has(s.profileId))
}

test('ranks by roles covered, then matching skills, then total', async () => {
  const hackathon = SHARED_HACKATHONS[0]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Frontend'], ownerRole: 'Design' })
  // Created in reverse of the expected order, so creation order can't explain a correct result.
  const u4 = (await newAttendee('U4', hackathon, ['Python'])).user // 1 role, 1 matching, 1 total
  const u3 = (await newAttendee('U3', hackathon, ['Python', 'Figma', 'UX Research'])).user // 1 role, 1 matching, 3 total
  const u2 = (await newAttendee('U2', hackathon, ['Node', 'Postgres', 'Go'])).user // 1 role, 3 matching
  const u1 = (await newAttendee('U1', hackathon, ['Node', 'React'])).user // 2 roles

  const mine = only(await suggestions(owner, team.id), [u1, u2, u3, u4])
  expect(mine.map((s) => s.profileId)).toEqual([u1.id, u2.id, u3.id, u4.id])

  const [s1, s2, s3, s4] = mine
  expect(s1.coveredRoles.map((r) => r.roleName).sort()).toEqual(['Backend', 'Frontend'])
  expect(s1).toMatchObject({ displayName: u1.displayName, matchingSkillCount: 2, totalSkillCount: 2, pending: null })
  expect(s2).toMatchObject({ matchingSkillCount: 3, totalSkillCount: 3 })
  expect(s2.coveredRoles).toEqual([expect.objectContaining({ roleName: 'Backend', skills: ['Go', 'Node', 'Postgres'] })])
  expect(s3).toMatchObject({ matchingSkillCount: 1, totalSkillCount: 3 })
  expect(s4).toMatchObject({ matchingSkillCount: 1, totalSkillCount: 1 })
})

test('ties break by display name', async () => {
  const hackathon = SHARED_HACKATHONS[3]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  // Same skills, so only the name decides; created Zed first so creation order can't explain the result.
  const zed = (await newAttendee('Zed', hackathon, ['Node'])).user
  const abe = (await newAttendee('Abe', hackathon, ['Node'])).user

  const mine = only(await suggestions(owner, team.id), [abe, zed])
  expect(mine.map((s) => s.profileId)).toEqual([abe.id, zed.id])
})

test('the Amira/Ben case', async () => {
  const hackathon = SHARED_HACKATHONS[1]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const ben = (await newAttendee('Ben', hackathon, ['Python'])).user
  const amira = (await newAttendee('Amira', hackathon, ['Node', 'Postgres', 'Docker'])).user

  const mine = only(await suggestions(owner, team.id), [amira, ben])
  expect(mine.map((s) => s.profileId)).toEqual([amira.id, ben.id])
  // Docker is a DevOps skill, so it doesn't count toward Backend.
  expect(mine[0].coveredRoles).toHaveLength(1)
  expect(mine[0].coveredRoles[0]).toMatchObject({ roleName: 'Backend', skills: ['Node', 'Postgres'] })
  expect(mine[0]).toMatchObject({ matchingSkillCount: 2, totalSkillCount: 3 })
  expect(mine[1].coveredRoles[0]).toMatchObject({ roleName: 'Backend', skills: ['Python'] })

  // Once Amira fills the only open role, the team needs nobody: no suggestions at all.
  expect((await decide(owner, (await requestJoin(amira, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  expect(await suggestions(owner, team.id)).toEqual([])
})

test('excludes', async () => {
  const hackathon = SHARED_HACKATHONS[2]
  // The owner has Backend skills too, but never shows up for their own team.
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon, ['Node'])
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })

  const included = (await newAttendee('Included', hackathon, ['Node'])).user
  // Not attending this hackathon.
  const absent = await createTestUser('Absent')
  await saveProfile(absent, ['Node'])
  // Already on another team at this hackathon.
  const { user: otherOwner } = await newAttendee('OtherOwner', hackathon, ['Postgres'])
  const otherTeam = await makeTeam(otherOwner, { hackathonId, openRoles: ['Backend'] })
  const taken = (await newAttendee('Taken', hackathon, ['Node'])).user
  expect((await decide(otherOwner, (await requestJoin(taken, otherTeam.id, 'Backend')).id, 'accept')).status()).toBe(200)
  // Only Design skills, and Design isn't open.
  const designer = (await newAttendee('Designer', hackathon, ['Figma', 'UX Research'])).user

  const ids = (await suggestions(owner, team.id)).map((s) => s.profileId)
  expect(ids).toContain(included.id)
  for (const excluded of [owner, absent, otherOwner, taken, designer]) expect(ids).not.toContain(excluded.id)
})

test('shows pending', async () => {
  const hackathon = SHARED_HACKATHONS[3]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Frontend'] })
  const u1 = (await newAttendee('Invited', hackathon, ['Node', 'React'])).user
  const u2 = (await newAttendee('Asker', hackathon, ['Node'])).user
  const u3 = (await newAttendee('Untouched', hackathon, ['Node'])).user

  await invite(owner, team.id, u1.id, 'Backend')
  await requestJoin(u2, team.id, 'Backend')

  const mine = only(await suggestions(owner, team.id), [u1, u2, u3])
  const byId = new Map(mine.map((s) => [s.profileId, s]))
  expect(byId.get(u1.id)?.pending).toBe('invite')
  expect(byId.get(u2.id)?.pending).toBe('request')
  expect(byId.get(u3.id)?.pending).toBeNull()
})

test('owner only', async () => {
  const hackathon = SHARED_HACKATHONS[0]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  const member = (await newAttendee('Member', hackathon, ['Node'])).user
  expect((await decide(owner, (await requestJoin(member, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  const stranger = (await newAttendee('Stranger', hackathon)).user

  await expectError(await (await api(member)).get(`/api/teams/${team.id}/suggestions`), 403, 'forbidden')
  await expectError(await (await api(stranger)).get(`/api/teams/${team.id}/suggestions`), 403, 'forbidden')
  await expectError(await (await api(null)).get(`/api/teams/${team.id}/suggestions`), 401, 'unauthorized')
  await expectError(
    await (await api(owner)).get('/api/teams/00000000-0000-4000-8000-00000000dead/suggestions'),
    404,
    'not_found',
  )
})
