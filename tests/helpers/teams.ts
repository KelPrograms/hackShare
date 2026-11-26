import { expect, type APIResponse } from '@playwright/test'
import type { Role } from '../../src/shared/api/profiles'
import type { Inbox, JoinRequest, Team } from '../../src/shared/api/teams'
import { api } from './api'
import { attend, hackathonByName } from './hackathons'
import { saveProfile } from './profiles'
import { createTestUser, type TestUser } from './users'

export { attend } from './hackathons'

let roleCache: Role[] | null = null

/** Role id by name ('Backend', 'Frontend', 'Design', ...). Roles are fixed seed data, cached per worker. */
export async function roleId(user: TestUser, name: string): Promise<number> {
  if (!roleCache) {
    const res = await (await api(user)).get('/api/roles')
    expect(res.status(), 'GET /api/roles').toBe(200)
    roleCache = (await res.json()) as Role[]
  }
  const role = roleCache.find((r) => r.name === name)
  if (!role) throw new Error(`seed has no role named ${name}`)
  return role.id
}

/** A new user with a saved profile who attends the named hackathon. Returns the user and the hackathon id. */
export async function newAttendee(
  label: string,
  hackathonName: string,
  skills: string[] = [],
): Promise<{ user: TestUser; hackathonId: string }> {
  const user = await createTestUser(label)
  await saveProfile(user, skills)
  const hackathon = await hackathonByName(user, hackathonName)
  await attend(user, hackathon.id)
  return { user, hackathonId: hackathon.id }
}

/** Creates a team owned by `owner` (who must already have a profile and attend). Open roles by name; repeats allowed. */
export async function makeTeam(
  owner: TestUser,
  opts: { hackathonId: string; openRoles: string[]; ownerRole?: string; name?: string },
): Promise<Team> {
  const data = {
    hackathonId: opts.hackathonId,
    name: opts.name ?? `Team ${owner.displayName}`,
    description: 'Made by a test.',
    ownerRoleId: await roleId(owner, opts.ownerRole ?? 'Frontend'),
    openRoleIds: await Promise.all(opts.openRoles.map((r) => roleId(owner, r))),
  }
  const res = await (await api(owner)).post('/api/teams', { data })
  expect(res.status(), `POST /api/teams: ${(await res.text()).slice(0, 200)}`).toBe(201)
  return (await res.json()) as Team
}

export async function getTeam(user: TestUser, teamId: string): Promise<Team> {
  const res = await (await api(user)).get(`/api/teams/${teamId}`)
  expect(res.status(), `GET /api/teams/${teamId}: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return (await res.json()) as Team
}

/** Candidate asks to join a team for a role (expects 201). */
export async function requestJoin(candidate: TestUser, teamId: string, role: string): Promise<JoinRequest> {
  const res = await (await api(candidate)).post(`/api/teams/${teamId}/requests`, {
    data: { roleId: await roleId(candidate, role) },
  })
  expect(res.status(), `POST requests: ${(await res.text()).slice(0, 200)}`).toBe(201)
  return (await res.json()) as JoinRequest
}

/** Owner invites a candidate for a role (expects 201). */
export async function invite(owner: TestUser, teamId: string, candidateId: string, role: string): Promise<JoinRequest> {
  const res = await (await api(owner)).post(`/api/teams/${teamId}/invites`, {
    data: { candidateId, roleId: await roleId(owner, role) },
  })
  expect(res.status(), `POST invites: ${(await res.text()).slice(0, 200)}`).toBe(201)
  return (await res.json()) as JoinRequest
}

/** POST /api/join-requests/:id/<action> as `user`; returns the raw response so tests can check errors. */
export async function decide(
  user: TestUser,
  joinRequestId: string,
  action: 'accept' | 'decline' | 'cancel',
): Promise<APIResponse> {
  return (await api(user)).post(`/api/join-requests/${joinRequestId}/${action}`)
}

export async function inbox(user: TestUser): Promise<Inbox> {
  const res = await (await api(user)).get('/api/inbox')
  expect(res.status(), 'GET /api/inbox').toBe(200)
  return (await res.json()) as Inbox
}

/** The status of one of the user's own items, read from their inbox's outgoing list (it keeps every status). */
export async function outgoingStatus(user: TestUser, joinRequestId: string): Promise<string | undefined> {
  return (await inbox(user)).outgoing.find((r) => r.id === joinRequestId)?.status
}
