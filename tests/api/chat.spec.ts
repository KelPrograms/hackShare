import { test, expect } from '@playwright/test'
import type { Message } from '../../src/shared/api/chat'
import { api, expectError } from '../helpers/api'
import { directRoom, directRoomRaw, messages, post, postRaw, rooms, teamRoom } from '../helpers/chat'
import { SHARED_HACKATHONS } from '../helpers/hackathons'
import { decide, makeTeam, newAttendee, requestJoin } from '../helpers/teams'

const [MAPLE, PACIFIC, MONTREAL, ATLANTIC] = SHARED_HACKATHONS

test('team room on create', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const list = await rooms(owner)
  expect(list).toHaveLength(1)
  expect(list[0]).toMatchObject({ kind: 'team', teamId: team.id, title: team.name, unreadCount: 0, readOnly: false })
  expect(await messages(owner, list[0].id)).toEqual([])
  // Catch-up in an empty room (after=0) is an empty page, not an error.
  expect(await messages(owner, list[0].id, '?after=0')).toEqual([])
})

test('members only', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const { user: stranger } = await newAttendee('Stranger', PACIFIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const room = await teamRoom(owner, team.id)
  await post(owner, room.id, 'members only, please')

  await expectError(await postRaw(stranger, room.id, 'let me in'), 403, 'forbidden')
  await expectError(await (await api(stranger)).get(`/api/rooms/${room.id}/messages`), 403, 'forbidden')
  await expectError(await (await api(stranger)).post(`/api/rooms/${room.id}/read`), 403, 'forbidden')
  expect((await rooms(stranger)).map((r) => r.id)).not.toContain(room.id)

  await expectError(await postRaw(owner, '00000000-0000-4000-8000-00000000dead', 'hello?'), 404, 'not_found')
  const anon = await api(null)
  await expectError(await anon.get('/api/rooms'), 401, 'unauthorized')
  await expectError(await anon.get(`/api/rooms/${room.id}/messages`), 401, 'unauthorized')
  await expectError(await anon.post(`/api/rooms/${room.id}/messages`, { data: { body: 'hi' } }), 401, 'unauthorized')
})

test('direct room needs a request', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MONTREAL)
  const { user: candidate } = await newAttendee('Candidate', MONTREAL)
  const { user: member } = await newAttendee('Member', MONTREAL)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  expect((await decide(owner, (await requestJoin(member, team.id, 'Design')).id, 'accept')).status()).toBe(200)

  // No request or invite between them yet.
  await expectError(await directRoomRaw(owner, team.id, candidate.id), 403, 'forbidden')
  await expectError(await directRoomRaw(candidate, team.id), 403, 'forbidden')

  await requestJoin(candidate, team.id, 'Backend')
  const roomId = await directRoom(owner, team.id, candidate.id)
  expect(await directRoom(owner, team.id, candidate.id)).toBe(roomId) // get-or-create
  expect(await directRoom(candidate, team.id)).toBe(roomId) // the candidate gets the same room
  await expectError(await directRoomRaw(owner, team.id), 400, 'invalid') // the owner must say who
  await expectError(
    await directRoomRaw(owner, '00000000-0000-4000-8000-00000000dead', candidate.id),
    404,
    'not_found',
  )

  const forCandidate = (await rooms(candidate)).find((r) => r.id === roomId)
  expect(forCandidate).toMatchObject({ kind: 'direct', teamId: team.id, readOnly: false })
  expect(forCandidate?.title).toBe(`${owner.displayName} · ${team.name}`)
  expect((await rooms(owner)).find((r) => r.id === roomId)?.title).toBe(`${candidate.displayName} · ${team.name}`)

  // Both sides can talk; another team member can't see it.
  await post(candidate, roomId, 'hi, can I join?')
  await post(owner, roomId, 'tell me more')
  expect((await messages(owner, roomId)).map((m) => m.body)).toEqual(['tell me more', 'hi, can I join?'])
  await expectError(await (await api(member)).get(`/api/rooms/${roomId}/messages`), 403, 'forbidden')
  // The candidate isn't in the team room before joining.
  await expectError(await (await api(candidate)).get(`/api/rooms/${(await teamRoom(owner, team.id)).id}/messages`), 403, 'forbidden')
})

test('declined is read-only', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', ATLANTIC)
  const { user: candidate } = await newAttendee('Candidate', ATLANTIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const request = await requestJoin(candidate, team.id, 'Backend')
  const roomId = await directRoom(candidate, team.id)
  await post(candidate, roomId, 'before the decision')

  expect((await decide(owner, request.id, 'decline')).status()).toBe(200)
  await expectError(await postRaw(candidate, roomId, 'please reconsider'), 403, 'read_only')
  await expectError(await postRaw(owner, roomId, 'sorry'), 403, 'read_only')
  // Still readable, and marked read-only in the room list.
  expect((await messages(candidate, roomId)).map((m) => m.body)).toEqual(['before the decision'])
  expect((await rooms(candidate)).find((r) => r.id === roomId)?.readOnly).toBe(true)
})

test('stays after joining', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const { user: candidate } = await newAttendee('Candidate', MAPLE)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const request = await requestJoin(candidate, team.id, 'Backend')
  const roomId = await directRoom(owner, team.id, candidate.id)
  await post(owner, roomId, 'welcome soon')
  const teamRoomId = (await teamRoom(owner, team.id)).id
  await post(owner, teamRoomId, 'posted before you joined')
  expect((await decide(owner, request.id, 'accept')).status()).toBe(200)

  // The direct room stays open after joining.
  const list = await rooms(candidate)
  expect(list.find((r) => r.id === roomId)).toMatchObject({ kind: 'direct', readOnly: false })
  await post(candidate, roomId, 'thanks for having me')
  // New members get the team room, with its full history.
  expect(list.map((r) => r.id)).toContain(teamRoomId)
  expect((await messages(candidate, teamRoomId)).map((m) => m.body)).toEqual(['posted before you joined'])
})

test('leaver loses access', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const { user: member } = await newAttendee('Member', PACIFIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  expect((await decide(owner, (await requestJoin(member, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  const room = await teamRoom(member, team.id)
  await post(member, room.id, 'hello team')
  expect((await messages(member, room.id)).map((m) => m.body)).toEqual(['hello team'])

  expect((await (await api(member)).post(`/api/teams/${team.id}/leave`)).status()).toBe(204)
  await expectError(await (await api(member)).get(`/api/rooms/${room.id}/messages`), 403, 'forbidden')
  await expectError(await postRaw(member, room.id, 'still here?'), 403, 'forbidden')
  expect((await rooms(member)).map((r) => r.id)).not.toContain(room.id)
})

test('pagination', async () => {
  test.setTimeout(120_000) // 35 sequential posts
  const { user: owner, hackathonId } = await newAttendee('Owner', MONTREAL)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const room = await teamRoom(owner, team.id)
  const sent: Message[] = []
  for (let n = 1; n <= 35; n++) sent.push(await post(owner, room.id, `#${n}`))

  const latest = await messages(owner, room.id)
  expect(latest).toHaveLength(30)
  expect(latest.map((m) => m.body)).toEqual(Array.from({ length: 30 }, (_, i) => `#${35 - i}`)) // newest first

  const oldestShown = latest[latest.length - 1]
  const older = await messages(owner, room.id, `?before=${oldestShown.id}`)
  expect(older.map((m) => m.body)).toEqual(['#5', '#4', '#3', '#2', '#1'])

  const caughtUp = await messages(owner, room.id, `?after=${sent[32].id}`) // after #33
  expect(caughtUp.map((m) => m.body)).toEqual(['#34', '#35']) // oldest first

  expect((await messages(owner, room.id, '?limit=5')).map((m) => m.body)).toEqual(['#35', '#34', '#33', '#32', '#31'])

  // after=0 = catch up from the very start (a client that holds no messages yet, e.g. an empty room on reconnect).
  const fromStart = await messages(owner, room.id, '?after=0')
  expect(fromStart.map((m) => m.body)).toEqual(Array.from({ length: 30 }, (_, i) => `#${i + 1}`)) // oldest first
  expect((await messages(owner, room.id, `?after=${fromStart[29].id}`)).map((m) => m.body)).toEqual(
    ['#31', '#32', '#33', '#34', '#35'],
  ) // the next page continues from the cursor
  const client = await api(owner)
  await expectError(await client.get(`/api/rooms/${room.id}/messages?before=0`), 400, 'invalid')
  await expectError(await client.get(`/api/rooms/${room.id}/messages?after=-1`), 400, 'invalid')
  await expectError(await client.get(`/api/rooms/${room.id}/messages?before=5&after=3`), 400, 'invalid')
  await expectError(await client.get(`/api/rooms/${room.id}/messages?limit=101`), 400, 'invalid')
  await expectError(await client.get(`/api/rooms/${room.id}/messages?before=abc`), 400, 'invalid')
})

test('unread counts', async () => {
  const { user: a, hackathonId } = await newAttendee('ReaderA', ATLANTIC)
  const { user: b } = await newAttendee('WriterB', ATLANTIC)
  const team = await makeTeam(a, { hackathonId, openRoles: ['Backend'] })
  expect((await decide(a, (await requestJoin(b, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  const room = await teamRoom(a, team.id)

  for (const body of ['one', 'two', 'three']) await post(b, room.id, body)
  expect((await teamRoom(a, team.id)).unreadCount).toBe(3)
  expect((await teamRoom(b, team.id)).unreadCount).toBe(0) // your own messages don't count
  expect((await teamRoom(a, team.id)).lastMessageAt).not.toBeNull()

  const read = await (await api(a)).post(`/api/rooms/${room.id}/read`)
  expect(read.status()).toBe(204)
  expect((await teamRoom(a, team.id)).unreadCount).toBe(0)

  await post(b, room.id, 'four')
  expect((await teamRoom(a, team.id)).unreadCount).toBe(1)
})

test('rooms are ordered by most recent activity', async () => {
  const { user: owner, hackathonId } = await newAttendee('Owner', PACIFIC)
  const { user: candidate } = await newAttendee('Candidate', PACIFIC)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend', 'Design'] })
  const room = await teamRoom(owner, team.id)
  await post(owner, room.id, 'an older message')

  // A brand-new direct room counts from its creation, which is newer than the team room's last message.
  await requestJoin(candidate, team.id, 'Backend')
  const directId = await directRoom(owner, team.id, candidate.id)
  expect((await rooms(owner)).map((r) => r.id)).toEqual([directId, room.id])

  // A new message moves the team room back to the top.
  await post(owner, room.id, 'a newer message')
  expect((await rooms(owner)).map((r) => r.id)).toEqual([room.id, directId])
})

test('message body validation', async () => {
  // Review Focus 3: whitespace-only and over-long bodies are rejected; emoji survive the round trip.
  const { user: owner, hackathonId } = await newAttendee('Owner', MAPLE)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const room = await teamRoom(owner, team.id)

  await expectError(await postRaw(owner, room.id, '   '), 400, 'invalid')
  await expectError(await postRaw(owner, room.id, ''), 400, 'invalid')
  await expectError(await postRaw(owner, room.id, 'x'.repeat(2001)), 400, 'invalid')
  await expectError(await (await api(owner)).post(`/api/rooms/${room.id}/messages`, { data: {} }), 400, 'invalid')

  const longest = await post(owner, room.id, 'y'.repeat(2000))
  expect(longest.body).toHaveLength(2000)

  const emoji = await post(owner, room.id, '  ship it 🚀  ')
  expect(emoji.body).toBe('ship it 🚀') // trimmed, emoji intact
  expect(emoji).toMatchObject({ roomId: room.id, senderId: owner.id, senderName: owner.displayName })
  const [latest] = await messages(owner, room.id, '?limit=1')
  expect(latest.body).toBe('ship it 🚀')
  expect(latest.id).toBe(emoji.id)
})
