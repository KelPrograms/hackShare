import { expect, type APIResponse } from '@playwright/test'
import type { Message, RoomSummary } from '../../src/shared/api/chat'
import { api } from './api'
import type { TestUser } from './users'

export async function rooms(user: TestUser): Promise<RoomSummary[]> {
  const res = await (await api(user)).get('/api/rooms')
  expect(res.status(), `GET /api/rooms: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return (await res.json()) as RoomSummary[]
}

/** The team room of a team, as the given user sees it in their room list. */
export async function teamRoom(user: TestUser, teamId: string): Promise<RoomSummary> {
  const room = (await rooms(user)).find((r) => r.kind === 'team' && r.teamId === teamId)
  if (!room) throw new Error(`no team room for team ${teamId} in ${user.displayName}'s rooms`)
  return room
}

/** POST a message as `user`; returns the raw response so tests can check errors. */
export async function postRaw(user: TestUser, roomId: string, body: string): Promise<APIResponse> {
  return (await api(user)).post(`/api/rooms/${roomId}/messages`, { data: { body } })
}

/** POST a message as `user` (expects 201). */
export async function post(user: TestUser, roomId: string, body: string): Promise<Message> {
  const res = await postRaw(user, roomId, body)
  expect(res.status(), `POST message: ${(await res.text()).slice(0, 200)}`).toBe(201)
  return (await res.json()) as Message
}

/** GET a page of messages; `query` is e.g. '' (latest page), '?before=12', '?after=40'. */
export async function messages(user: TestUser, roomId: string, query = ''): Promise<Message[]> {
  const res = await (await api(user)).get(`/api/rooms/${roomId}/messages${query}`)
  expect(res.status(), `GET messages${query}: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return (await res.json()) as Message[]
}

/** Get-or-create the direct room between a team and a candidate (owner passes candidateId; the candidate omits it). */
export async function directRoomRaw(user: TestUser, teamId: string, candidateId?: string): Promise<APIResponse> {
  return (await api(user)).post(`/api/teams/${teamId}/direct-room`, { data: candidateId ? { candidateId } : {} })
}

export async function directRoom(user: TestUser, teamId: string, candidateId?: string): Promise<string> {
  const res = await directRoomRaw(user, teamId, candidateId)
  expect(res.status(), `POST direct-room: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return ((await res.json()) as { roomId: string }).roomId
}
