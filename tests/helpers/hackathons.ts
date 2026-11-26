import { expect } from '@playwright/test'
import type { Hackathon } from '../../src/shared/api/hackathons'
import { api } from './api'
import type { TestUser } from './users'

// Tests run in parallel against one shared database, so a test that checks an exact attendee count
// gets a hackathon no other test attends:
//   - Hack Western: only the e2e "mark attending" test. API tests never attend it.
//   - Prairie Build Weekend: only the API "attend and leave" test.
// Every other test (teams, matching, chat) uses one of SHARED_HACKATHONS.
export const E2E_COUNT_HACKATHON = 'Hack Western'
export const API_COUNT_HACKATHON = 'Prairie Build Weekend'
export const SHARED_HACKATHONS = ['Maple Hacks', 'Pacific Code Jam', 'HackMontréal', 'Atlantic Hack Sprint'] as const

export async function listHackathons(user: TestUser): Promise<Hackathon[]> {
  const res = await (await api(user)).get('/api/hackathons')
  expect(res.status(), 'GET /api/hackathons').toBe(200)
  return (await res.json()) as Hackathon[]
}

export async function hackathonByName(user: TestUser, name: string): Promise<Hackathon> {
  const found = (await listHackathons(user)).find((h) => h.name === name)
  if (!found) throw new Error(`seed has no hackathon named ${name}`)
  return found
}

/** Marks the user attending (the user needs a saved profile first). */
export async function attend(user: TestUser, hackathonId: string): Promise<Hackathon> {
  const res = await (await api(user)).post(`/api/hackathons/${hackathonId}/attendance`)
  expect(res.status(), `POST attendance: ${(await res.text()).slice(0, 200)}`).toBe(200)
  return (await res.json()) as Hackathon
}
