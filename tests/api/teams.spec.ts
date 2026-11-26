import { test, expect } from '@playwright/test'
import type { HackathonDetail, Hackathon } from '../../src/shared/api/hackathons'
import type { JoinRequest, Team, TeamSummary } from '../../src/shared/api/teams'
import { api, expectError } from '../helpers/api'
import { hackathonByName, SHARED_HACKATHONS } from '../helpers/hackathons'
import { saveProfile } from '../helpers/profiles'
import {
  decide,
  getTeam,
  inbox,
  invite,
  makeTeam,
  newAttendee,
  outgoingStatus,
  requestJoin,
  roleId,
} from '../helpers/teams'
import { createTestUser } from '../helpers/users'

// Each test uses its own new users, so tests can share these hackathons safely (see tests/helpers/hackathons.ts).
const [MAPLE, PACIFIC, MONTREAL, ATLANTIC] = SHARED_HACKATHONS

const roleNames = (team: Team | TeamSummary) => team.openRoles.map((r) => r.roleName).sort()

test('create team', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const client = await api(owner)
  const data = {
    hackathonId,
    name: `Team ${owner.displayName}`,
    description: 'We build things.',
    ownerRoleId: await roleId(owner, 'Frontend'),
    openRoleIds: [await roleId(owner, 'Backend'), await roleId(owner, 'Design')],
  }
  const res = await client.post('/api/teams', { data })
  expect(res.status(), (await res.text()).slice(0, 200)).toBe(201)
  const team = (await res.json()) as Team
  expect(team.name).toBe(data.name)
  expect(team.hackathonId).toBe(hackathonId)
  expect(team.ownerId).toBe(owner.id)
  expect(team.memberCount).toBe(1)
  expect(team.maxTeamSize).toBe(4)
  expect(team.members).toEqual([
    expect.objectContaining({ profileId: owner.id, displayName: owner.displayName, roleName: 'Frontend', isOwner: true }),
  ])
  expect(roleNames(team)).toEqual(['Backend', 'Design'])
  expect(team.viewer).toEqual({ isOwner: true, isMember: true, pending: null })

  // The team is listed for its hackathon, and the owner now shows as on a team there.
  const list = (await (await client.get(`/api/hackathons/${hackathonId}/teams`)).json()) as TeamSummary[]
  expect(list.map((t) => t.id)).toContain(team.id)
  const detail = (await (await client.get(`/api/hackathons/${hackathonId}`)).json()) as HackathonDetail
  expect(detail.attendees.find((a) => a.id === owner.id)?.onTeam).toBe(true)

  // Already on a team at this hackathon.
  await expectError(await client.post('/api/teams', { data: { ...data, name: 'Second team' } }), 409, 'on_team_for_hackathon')

  // Not attending.
  const stayHome = await createTestUser('StayHome')
  await saveProfile(stayHome)
  await expectError(
    await (await api(stayHome)).post('/api/teams', { data: { ...data, name: 'Ghost team' } }),
    409,
    'not_attending',
  )

  // No profile.
  const noProfile = await createTestUser('NoProfile')
  await expectError(
    await (await api(noProfile)).post('/api/teams', { data: { ...data, name: 'Faceless team' } }),
    409,
    'profile_required',
  )

  // Owner + open roles must fit the hackathon's max team size (4 here): 1 + 4 is too many, 1 + 3 fits.
  const { user: big } = await newAttendee('BigPlans', PACIFIC)
  const backend = await roleId(big, 'Backend')
  const tooMany = { ...data, name: 'Too big', openRoleIds: [backend, backend, backend, backend] }
  await expectError(await (await api(big)).post('/api/teams', { data: tooMany }), 400, 'invalid')
  const justRight = await (await api(big)).post('/api/teams', { data: { ...tooMany, openRoleIds: [backend, backend, backend] } })
  expect(justRight.status()).toBe(201)
  expect(((await justRight.json()) as Team).openRoles).toHaveLength(3)

  // Bad input.
  const { user: picky } = await newAttendee('Picky', PACIFIC)
  await expectError(await (await api(picky)).post('/api/teams', { data: { ...data, name: '   ' } }), 400, 'invalid')
  await expectError(await (await api(picky)).post('/api/teams', { data: { ...data, openRoleIds: [999] } }), 400, 'invalid')
})

test('request and accept', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const { user: candidate } = await newAttendee('Candidate', MAPLE, ['Node'])
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })

  const request = await requestJoin(candidate, team.id, 'Backend')
  expect(request).toMatchObject({
    teamId: team.id,
    hackathonId,
    candidateId: candidate.id,
    candidateName: candidate.displayName,
    roleName: 'Backend',
    direction: 'request',
    status: 'pending',
  })
  expect((await getTeam(candidate, team.id)).viewer.pending?.id).toBe(request.id)

  const res = await decide(owner, request.id, 'accept')
  expect(res.status(), (await res.text()).slice(0, 200)).toBe(200)
  expect(((await res.json()) as JoinRequest).status).toBe('accepted')

  const after = await getTeam(owner, team.id)
  expect(after.memberCount).toBe(2)
  expect(after.members).toContainEqual(
    expect.objectContaining({ profileId: candidate.id, roleName: 'Backend', isOwner: false }),
  )
  expect(roleNames(after)).toEqual(['Design'])
  expect((await getTeam(candidate, team.id)).viewer).toEqual({ isOwner: false, isMember: true, pending: null })
  expect(await outgoingStatus(candidate, request.id)).toBe('accepted')

  // Already a member of this very team.
  await expectError(
    await (await api(candidate)).post(`/api/teams/${team.id}/requests`, { data: { roleId: await roleId(candidate, 'Design') } }),
    409,
    'already_on_team',
  )
})

test('only the right side decides', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MONTREAL)
  const { user: candidate } = await newAttendee('Candidate', MONTREAL)
  const { user: invitee } = await newAttendee('Invitee', MONTREAL)
  const { user: stranger } = await newAttendee('Stranger', MONTREAL)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })

  // A request is decided by the owner and cancelled by the candidate.
  const request = await requestJoin(candidate, team.id, 'Backend')
  await expectError(await decide(candidate, request.id, 'accept'), 403, 'forbidden')
  await expectError(await decide(stranger, request.id, 'decline'), 403, 'forbidden')
  await expectError(await decide(stranger, request.id, 'accept'), 403, 'forbidden')
  await expectError(await decide(owner, request.id, 'cancel'), 403, 'forbidden')
  const cancelled = await decide(candidate, request.id, 'cancel')
  expect(cancelled.status()).toBe(200)
  expect(((await cancelled.json()) as JoinRequest).status).toBe('cancelled')
  await expectError(await decide(owner, request.id, 'accept'), 409, 'not_pending')

  // Only the owner can invite.
  await expectError(
    await (await api(stranger)).post(`/api/teams/${team.id}/invites`, {
      data: { candidateId: invitee.id, roleId: await roleId(stranger, 'Design') },
    }),
    403,
    'forbidden',
  )

  // An invite is decided by the candidate and cancelled by the owner.
  const sent = await invite(owner, team.id, invitee.id, 'Design')
  expect(sent).toMatchObject({ direction: 'invite', status: 'pending', candidateId: invitee.id, roleName: 'Design' })
  await expectError(await decide(owner, sent.id, 'accept'), 403, 'forbidden')
  await expectError(await decide(owner, sent.id, 'decline'), 403, 'forbidden')
  await expectError(await decide(invitee, sent.id, 'cancel'), 403, 'forbidden')
  await expectError(await decide(stranger, sent.id, 'decline'), 403, 'forbidden')
  const withdrawn = await decide(owner, sent.id, 'cancel')
  expect(withdrawn.status()).toBe(200)
  expect(((await withdrawn.json()) as JoinRequest).status).toBe('cancelled')

  // A fresh invite that the candidate accepts.
  const again = await invite(owner, team.id, invitee.id, 'Design')
  const accepted = await decide(invitee, again.id, 'accept')
  expect(accepted.status(), (await accepted.text()).slice(0, 200)).toBe(200)
  expect((await getTeam(owner, team.id)).members.map((m) => m.profileId)).toContain(invitee.id)

  // A declined request.
  const { user: hopeful } = await newAttendee('Hopeful', MONTREAL)
  const ask = await requestJoin(hopeful, team.id, 'Backend')
  const declined = await decide(owner, ask.id, 'decline')
  expect(declined.status()).toBe(200)
  expect(((await declined.json()) as JoinRequest).status).toBe('declined')
  expect(await outgoingStatus(hopeful, ask.id)).toBe('declined')

  // Unknown id.
  await expectError(await decide(owner, '00000000-0000-4000-8000-00000000dead', 'accept'), 404, 'not_found')
})

test('one team per hackathon', async () => {
  const { user: ownerA, hackathonId } = await newAttendee('OwnerA', ATLANTIC)
  const { user: ownerB } = await newAttendee('OwnerB', ATLANTIC)
  const { user: candidate } = await newAttendee('Candidate', ATLANTIC)
  const teamA = await makeTeam(ownerA, { hackathonId, openRoles: ['Backend'] })
  const teamB = await makeTeam(ownerB, { hackathonId, openRoles: ['Backend'] })
  const toA = await requestJoin(candidate, teamA.id, 'Backend')
  const toB = await requestJoin(candidate, teamB.id, 'Backend')

  expect((await decide(ownerA, toA.id, 'accept')).status()).toBe(200)
  expect(await outgoingStatus(candidate, toB.id)).toBe('cancelled')
  await expectError(await decide(ownerB, toB.id, 'accept'), 409, 'not_pending')

  // Now on a team at this hackathon: can't ask another team there, and can't be invited there.
  await expectError(
    await (await api(candidate)).post(`/api/teams/${teamB.id}/requests`, { data: { roleId: await roleId(candidate, 'Backend') } }),
    409,
    'on_team_for_hackathon',
  )
  await expectError(
    await (await api(ownerB)).post(`/api/teams/${teamB.id}/invites`, {
      data: { candidateId: candidate.id, roleId: await roleId(ownerB, 'Backend') },
    }),
    409,
    'on_team_for_hackathon',
  )

  // Requests need a profile and attendance.
  const outsider = await createTestUser('Outsider')
  await saveProfile(outsider)
  await expectError(
    await (await api(outsider)).post(`/api/teams/${teamB.id}/requests`, { data: { roleId: await roleId(outsider, 'Backend') } }),
    409,
    'not_attending',
  )
})

test('full team', async () => {
  // Maple Hacks allows 4: the owner plus three Backend slots.
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Backend', 'Backend'] })
  const candidates = await Promise.all([1, 2, 3, 4].map((n) => newAttendee(`Cand${n}`, MAPLE)))
  const requests: JoinRequest[] = []
  for (const { user } of candidates) requests.push(await requestJoin(user, team.id, 'Backend'))

  for (const r of requests.slice(0, 3)) expect((await decide(owner, r.id, 'accept')).status()).toBe(200)
  const full = await getTeam(owner, team.id)
  expect(full.memberCount).toBe(4)
  expect(full.openRoles).toHaveLength(0)

  await expectError(await decide(owner, requests[3].id, 'accept'), 409, 'team_full')
})

test('duplicate pending', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const { user: candidate } = await newAttendee('Candidate', PACIFIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  await requestJoin(candidate, team.id, 'Backend')

  await expectError(
    await (await api(candidate)).post(`/api/teams/${team.id}/requests`, { data: { roleId: await roleId(candidate, 'Backend') } }),
    409,
    'duplicate_pending',
  )
  await expectError(
    await (await api(candidate)).post(`/api/teams/${team.id}/requests`, { data: { roleId: await roleId(candidate, 'Design') } }),
    409,
    'duplicate_pending',
  )
  // Either direction counts: the owner can't invite someone who already has a pending request.
  await expectError(
    await (await api(owner)).post(`/api/teams/${team.id}/invites`, {
      data: { candidateId: candidate.id, roleId: await roleId(owner, 'Design') },
    }),
    409,
    'duplicate_pending',
  )
  // A role the team doesn't need.
  const { user: other } = await newAttendee('Other', PACIFIC)
  await expectError(
    await (await api(other)).post(`/api/teams/${team.id}/requests`, { data: { roleId: await roleId(other, 'Mobile') } }),
    409,
    'role_filled',
  )
})

test('accept race', async () => {
  // One free slot, two pending requests, both accepted at the same moment: exactly one wins.
  const { user: owner, hackathonId } = await newAttendee('Owner', MONTREAL)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const [a, b] = await Promise.all([newAttendee('RacerA', MONTREAL), newAttendee('RacerB', MONTREAL)])
  const ra = await requestJoin(a.user, team.id, 'Backend')
  const rb = await requestJoin(b.user, team.id, 'Backend')

  const results = await Promise.all([decide(owner, ra.id, 'accept'), decide(owner, rb.id, 'accept')])
  const statuses = results.map((r) => r.status()).sort()
  expect(statuses).toEqual([200, 409])
  const loser = results.find((r) => r.status() === 409)!
  const code = ((await loser.json()) as { error: { code: string } }).error.code
  expect(['team_full', 'role_filled']).toContain(code)

  const after = await getTeam(owner, team.id)
  expect(after.memberCount).toBe(2)
  expect(after.openRoles).toHaveLength(0)
})

test('accept race across teams', async () => {
  // Review Focus 1: two owners accept the same candidate at the same moment. One wins, the other gets a 409, never a 500.
  const { user: ownerA, hackathonId } = await newAttendee('OwnerA', ATLANTIC)
  const { user: ownerB } = await newAttendee('OwnerB', ATLANTIC)
  const { user: candidate } = await newAttendee('Candidate', ATLANTIC)
  const teamA = await makeTeam(ownerA, { hackathonId, openRoles: ['Backend'] })
  const teamB = await makeTeam(ownerB, { hackathonId, openRoles: ['Backend'] })
  const toA = await requestJoin(candidate, teamA.id, 'Backend')
  const toB = await requestJoin(candidate, teamB.id, 'Backend')

  const results = await Promise.all([decide(ownerA, toA.id, 'accept'), decide(ownerB, toB.id, 'accept')])
  const statuses = results.map((r) => r.status()).sort()
  expect(statuses).toEqual([200, 409])
  const loser = results.find((r) => r.status() === 409)!
  const code = ((await loser.json()) as { error: { code: string } }).error.code
  expect(['already_on_team', 'not_pending']).toContain(code)

  // The candidate is on exactly one of the two teams.
  const onA = (await getTeam(ownerA, teamA.id)).members.some((m) => m.profileId === candidate.id)
  const onB = (await getTeam(ownerB, teamB.id)).members.some((m) => m.profileId === candidate.id)
  expect(Number(onA) + Number(onB)).toBe(1)
})

test('accept after role removed', async () => {
  // Review Focus 4: the owner removes the open role while a request for it is pending.
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const { user: candidate } = await newAttendee('Candidate', MAPLE)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  const request = await requestJoin(candidate, team.id, 'Backend')

  const patch = await (await api(owner)).patch(`/api/teams/${team.id}`, {
    data: { openRoleIds: [await roleId(owner, 'Design')] },
  })
  expect(patch.status(), (await patch.text()).slice(0, 200)).toBe(200)
  expect(roleNames((await patch.json()) as Team)).toEqual(['Design'])
  // The request stays pending...
  expect((await inbox(owner)).incoming.map((r) => r.id)).toContain(request.id)
  // ...but accepting it fails because the role is gone.
  await expectError(await decide(owner, request.id, 'accept'), 409, 'role_filled')
})

test('patch team', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const { user: member } = await newAttendee('Member', PACIFIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  expect((await decide(owner, (await requestJoin(member, team.id, 'Backend')).id, 'accept')).status()).toBe(200)

  const renamed = await (await api(owner)).patch(`/api/teams/${team.id}`, { data: { name: 'Renamed', description: 'New words.' } })
  expect(renamed.status()).toBe(200)
  expect((await renamed.json()) as Team).toMatchObject({ name: 'Renamed', description: 'New words.' })

  // 2 members + 3 open slots = 5 > 4.
  const backend = await roleId(owner, 'Backend')
  await expectError(
    await (await api(owner)).patch(`/api/teams/${team.id}`, { data: { openRoleIds: [backend, backend, backend] } }),
    400,
    'invalid',
  )
  await expectError(await (await api(member)).patch(`/api/teams/${team.id}`, { data: { name: 'Mine now' } }), 403, 'forbidden')
})

test('leave reopens role', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MONTREAL)
  const { user: member } = await newAttendee('Member', MONTREAL)
  const { user: stranger } = await newAttendee('Stranger', MONTREAL)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  expect((await decide(owner, (await requestJoin(member, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  expect(roleNames(await getTeam(owner, team.id))).toEqual(['Design'])

  const left = await (await api(member)).post(`/api/teams/${team.id}/leave`)
  expect(left.status()).toBe(204)
  const after = await getTeam(owner, team.id)
  expect(roleNames(after)).toEqual(['Backend', 'Design'])
  expect(after.members.map((m) => m.profileId)).not.toContain(member.id)
  expect(after.memberCount).toBe(1)

  await expectError(await (await api(owner)).post(`/api/teams/${team.id}/leave`), 403, 'forbidden')
  await expectError(await (await api(stranger)).post(`/api/teams/${team.id}/leave`), 403, 'forbidden')
})

test('leaving hackathon cancels pending', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', ATLANTIC)
  const { user: candidate } = await newAttendee('Candidate', ATLANTIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  const request = await requestJoin(candidate, team.id, 'Backend')

  const left = await (await api(candidate)).delete(`/api/hackathons/${hackathonId}/attendance`)
  expect(left.status()).toBe(200)
  expect(((await left.json()) as Hackathon).attending).toBe(false)
  expect(await outgoingStatus(candidate, request.id)).toBe('cancelled')
  expect((await inbox(owner)).incoming.map((r) => r.id)).not.toContain(request.id)

  // A pending invite is cancelled too.
  const { user: invitee } = await newAttendee('Invitee', ATLANTIC)
  const sent = await invite(owner, team.id, invitee.id, 'Design')
  expect((await (await api(invitee)).delete(`/api/hackathons/${hackathonId}/attendance`)).status()).toBe(200)
  expect(await outgoingStatus(owner, sent.id)).toBe('cancelled')

  // Someone on a team there can't leave the hackathon.
  await expectError(await (await api(owner)).delete(`/api/hackathons/${hackathonId}/attendance`), 409, 'on_team_for_hackathon')
})

test('delete team', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const { user: member } = await newAttendee('Member', MAPLE)
  const { user: hopeful } = await newAttendee('Hopeful', MAPLE)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  expect((await decide(owner, (await requestJoin(member, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  const pending = await requestJoin(hopeful, team.id, 'Design')

  await expectError(await (await api(member)).delete(`/api/teams/${team.id}`), 403, 'forbidden')

  const res = await (await api(owner)).delete(`/api/teams/${team.id}`)
  expect(res.status()).toBe(204)
  await expectError(await (await api(owner)).get(`/api/teams/${team.id}`), 404, 'not_found')
  expect(await outgoingStatus(hopeful, pending.id)).toBe('cancelled')
  const list = (await (await (await api(owner)).get(`/api/hackathons/${hackathonId}/teams`)).json()) as TeamSummary[]
  expect(list.map((t) => t.id)).not.toContain(team.id)

  // The former member is free again: they can start their own team at this hackathon.
  const own = await makeTeam(member, { hackathonId, openRoles: ['Design'] })
  expect(own.ownerId).toBe(member.id)
})

test('inbox', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const { user: candidate } = await newAttendee('Candidate', PACIFIC)
  const { user: invitee } = await newAttendee('Invitee', PACIFIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  const request = await requestJoin(candidate, team.id, 'Backend')
  const sent = await invite(owner, team.id, invitee.id, 'Design')

  const ownerBox = await inbox(owner)
  expect(ownerBox.incoming.map((r) => r.id)).toContain(request.id)
  expect(ownerBox.outgoing.map((r) => r.id)).toContain(sent.id)
  expect(ownerBox.incoming.map((r) => r.id)).not.toContain(sent.id)

  const candidateBox = await inbox(candidate)
  expect(candidateBox.outgoing).toContainEqual(expect.objectContaining({ id: request.id, status: 'pending', teamName: team.name }))
  expect(candidateBox.incoming.map((r) => r.id)).not.toContain(request.id)

  const inviteeBox = await inbox(invitee)
  expect(inviteeBox.incoming).toContainEqual(expect.objectContaining({ id: sent.id, direction: 'invite', status: 'pending' }))

  // Decided items leave incoming.
  expect((await decide(owner, request.id, 'decline')).status()).toBe(200)
  expect((await inbox(owner)).incoming.map((r) => r.id)).not.toContain(request.id)
})

test('teams need sign-in', async () => {
  const user = await createTestUser('Peek')
  const hackathon = await hackathonByName(user, PACIFIC)
  const anon = await api(null)
  await expectError(
    await anon.post('/api/teams', {
      data: { hackathonId: hackathon.id, name: 'Nope', description: '', ownerRoleId: 1, openRoleIds: [] },
    }),
    401,
    'unauthorized',
  )
  await expectError(await anon.get('/api/inbox'), 401, 'unauthorized')
  await expectError(await anon.get(`/api/hackathons/${hackathon.id}/teams`), 401, 'unauthorized')
})
