import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import type { Hackathon, HackathonDetail } from '../../src/shared/api/hackathons'
import { api, expectError } from '../helpers/api'
import { API_COUNT_HACKATHON, hackathonByName, listHackathons, SHARED_HACKATHONS } from '../helpers/hackathons'
import { saveProfile } from '../helpers/profiles'
import { createTestUser } from '../helpers/users'

test('list shows six hackathons with attending=false for a new user', async () => {
  const user = await createTestUser('Lister')
  const list = await listHackathons(user)
  expect(list).toHaveLength(6)
  expect(list.map((h) => h.name)).toContain('Hack Western')
  expect(list.every((h) => h.attending === false)).toBe(true)
  // Ordered by start date.
  const starts = list.map((h) => h.startsOn)
  expect(starts).toEqual([...starts].sort())
  const western = list.find((h) => h.name === 'Hack Western')!
  expect(western.maxTeamSize).toBe(4)
  expect(western.startsOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
})

test('attend and leave', async () => {
  const user = await createTestUser('Attender')
  await saveProfile(user, ['Node'])
  const client = await api(user)
  // No other test attends this hackathon, so the count only changes because of this test.
  const before = await hackathonByName(user, API_COUNT_HACKATHON)
  const url = `/api/hackathons/${before.id}/attendance`

  const first = await client.post(url)
  expect(first.status()).toBe(200)
  const attended = (await first.json()) as Hackathon
  expect(attended.attending).toBe(true)
  expect(attended.attendeeCount).toBe(before.attendeeCount + 1)

  // Attending twice is a no-op.
  const second = await client.post(url)
  expect(second.status()).toBe(200)
  const again = (await second.json()) as Hackathon
  expect(again.attending).toBe(true)
  expect(again.attendeeCount).toBe(before.attendeeCount + 1)

  const detail = (await (await client.get(`/api/hackathons/${before.id}`)).json()) as HackathonDetail
  expect(detail.attending).toBe(true)
  expect(detail.attendees).toContainEqual({ id: user.id, displayName: user.displayName, onTeam: false })
  expect(detail.attendeeCount).toBe(detail.attendees.length)
  expect((await hackathonByName(user, API_COUNT_HACKATHON)).attending).toBe(true)

  const left = await client.delete(url)
  expect(left.status()).toBe(200)
  const after = (await left.json()) as Hackathon
  expect(after.attending).toBe(false)
  expect(after.attendeeCount).toBe(before.attendeeCount)

  // Leaving when not attending is also a no-op.
  const leftAgain = await client.delete(url)
  expect(leftAgain.status()).toBe(200)
  expect(((await leftAgain.json()) as Hackathon).attendeeCount).toBe(before.attendeeCount)
  const detailAfter = (await (await client.get(`/api/hackathons/${before.id}`)).json()) as HackathonDetail
  expect(detailAfter.attendees.map((a) => a.id)).not.toContain(user.id)
})

test('attending needs a profile', async () => {
  const user = await createTestUser('NoProfileYet')
  const hackathon = await hackathonByName(user, SHARED_HACKATHONS[0])
  await expectError(await (await api(user)).post(`/api/hackathons/${hackathon.id}/attendance`), 409, 'profile_required')
})

test('unknown hackathon', async () => {
  const user = await createTestUser('Lost')
  await saveProfile(user)
  const client = await api(user)
  const missing = randomUUID()
  await expectError(await client.get(`/api/hackathons/${missing}`), 404, 'not_found')
  await expectError(await client.post(`/api/hackathons/${missing}/attendance`), 404, 'not_found')
  await expectError(await client.delete(`/api/hackathons/${missing}/attendance`), 404, 'not_found')
  await expectError(await client.get('/api/hackathons/not-a-uuid'), 404, 'not_found')
})

test('attendance needs sign-in', async () => {
  const user = await createTestUser('Peek')
  const hackathon = await hackathonByName(user, SHARED_HACKATHONS[0])
  const anon = await api(null)
  await expectError(await anon.get('/api/hackathons'), 401, 'unauthorized')
  await expectError(await anon.get(`/api/hackathons/${hackathon.id}`), 401, 'unauthorized')
  await expectError(await anon.post(`/api/hackathons/${hackathon.id}/attendance`), 401, 'unauthorized')
  await expectError(await anon.delete(`/api/hackathons/${hackathon.id}/attendance`), 401, 'unauthorized')
})
