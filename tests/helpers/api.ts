import { expect, request, type APIRequestContext, type APIResponse, type Page } from '@playwright/test'
import type { ApiErrorBody, ErrorCode } from '../../src/shared/api/core'
import type { TestUser } from './users'

const baseURL = process.env.BASE_URL ?? 'http://localhost:3000'

// An HTTP client for the API. With a user it sends `Authorization: Bearer <token>`; with null it is signed out.
export async function api(user: TestUser | null): Promise<APIRequestContext> {
  return request.newContext({
    baseURL,
    extraHTTPHeaders: user ? { Authorization: `Bearer ${user.token}` } : {},
  })
}

// Asserts the response is an error with the given status and the standard `{ error: { code, message } }` body.
export async function expectError(res: APIResponse, status: number, code: ErrorCode): Promise<void> {
  const text = await res.text()
  expect(res.status(), `expected ${status} ${code}, got ${res.status()}: ${text.slice(0, 300)}`).toBe(status)
  const body = JSON.parse(text) as ApiErrorBody
  expect(body.error.code).toBe(code)
  expect(typeof body.error.message).toBe('string')
}

// Signs in through the real sign-in page (test ids from Task F1.4).
export async function signInUI(page: Page, user: TestUser): Promise<void> {
  await page.goto('/signin')
  const email = page.getByTestId('signin-email')
  const password = page.getByTestId('signin-password')
  // On a slow dev server, typing can land before React hydrates the form, and hydration then resets the
  // controlled inputs to '' (the submit is then blocked by the empty required field). So: fill, submit,
  // and if we're still on /signin a little later, fill and submit again.
  await expect(async () => {
    if (!new URL(page.url()).pathname.startsWith('/signin')) return
    await email.fill(user.email)
    await password.fill(user.password)
    await page.getByTestId('signin-submit').click()
    await page.waitForURL((url) => !url.pathname.startsWith('/signin'), { timeout: 15_000 })
  }).toPass({ timeout: 50_000 })
}
