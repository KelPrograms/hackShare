import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { Me } from '../../src/shared/api/profiles'

test('sign up and build a profile', async ({ page }) => {
  const uuid = randomUUID()
  const email = `t-${uuid}@test.local`
  const password = `pw-${uuid}`
  const displayName = `E2E ${uuid.slice(0, 8)}`

  // The sign-up form reuses the sign-in form's email/password test ids.
  await page.goto('/signup')
  await page.getByTestId('signin-email').fill(email)
  await page.getByTestId('signin-password').fill(password)
  await page.getByTestId('signup-submit').click()
  await page.waitForURL('**/profile/edit')

  await page.getByTestId('profile-display-name').fill(displayName)
  await page.getByTestId('skill-search').fill('Postg')
  await page.getByTestId('skill-option').filter({ hasText: 'Postgres' }).first().click()

  const saved = page.waitForResponse((r) => r.url().endsWith('/api/profile') && r.request().method() === 'PUT')
  await page.getByTestId('profile-save').click()
  expect((await saved).status()).toBe(200)

  // page.request shares the browser's cookies, so this is the signed-in user.
  const me = (await (await page.request.get('/api/me')).json()) as Me
  expect(me.profile?.displayName).toBe(displayName)

  // Saving lands on the public profile page.
  await page.waitForURL(`**/u/${me.user.id}`)
  await expect(page.getByTestId('profile-name')).toHaveText(displayName)
  await expect(page.getByTestId('profile-skill').filter({ hasText: 'Postgres' })).toBeVisible()
  await expect(page.getByTestId('nav-user')).toHaveText(displayName)
})

test('demo user sign-in', async ({ page, request }) => {
  // Look up the demo user's display name through the API, so the test doesn't hard-code seed data.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await supabase.auth.signInWithPassword({
    email: process.env.NEXT_PUBLIC_DEMO_EMAIL ?? 'demo@teamfinder.dev',
    password: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? 'demo-password',
  })
  expect(error).toBeNull()
  const meRes = await request.get('/api/me', { headers: { Authorization: `Bearer ${data.session!.access_token}` } })
  const demoName = ((await meRes.json()) as Me).profile?.displayName
  expect(demoName, 'demo user should have a seeded profile').toBeTruthy()

  await page.goto('/signin')
  await page.getByTestId('demo-signin').click()
  await expect(page.getByTestId('nav-signout')).toBeVisible()
  await expect(page.getByTestId('nav-user')).toHaveText(demoName!)
})

test('signed-out redirects', async ({ page }) => {
  // Signed-in-only pages send a signed-out visitor to /signin, never an error page.
  // F3.5 adds /teams/new and /inbox; F5.5 adds /chat.
  for (const path of ['/profile/edit']) {
    await page.goto(path)
    // The redirect is streamed (HTTP 200, then a client-side replace after hydration), so wait for the navigation.
    await page.waitForURL(/\/signin(\?|$)/)
  }
})
