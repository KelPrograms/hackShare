import { test, expect } from '@playwright/test'
import { api, expectError } from '../helpers/api'
import { createTestUser } from '../helpers/users'

test('health is public', async () => {
  const client = await api(null)
  const res = await client.get('/api/health')
  expect(res.status()).toBe(200)
  expect(await res.json()).toEqual({ ok: true })
})

test('me requires sign-in', async () => {
  const client = await api(null)
  await expectError(await client.get('/api/me'), 401, 'unauthorized')
})

test('me returns the bearer user', async () => {
  const user = await createTestUser('Health')
  const client = await api(user)
  const res = await client.get('/api/me')
  expect(res.status(), (await res.text()).slice(0, 300)).toBe(200)
  const body = (await res.json()) as { user: { id: string; email: string } }
  expect(body.user.id).toBe(user.id)
  expect(body.user.email).toBe(user.email)
})
