import { test, expect, type Locator } from '@playwright/test'
import { signInUI } from '../helpers/api'
import { E2E_COUNT_HACKATHON } from '../helpers/hackathons'
import { saveProfile } from '../helpers/profiles'
import { createTestUser } from '../helpers/users'

/** Reads the first whole number in the card's attendee-count text (e.g. "12 attending" → 12). */
async function countIn(card: Locator): Promise<number> {
  const text = (await card.getByTestId('attendee-count').textContent()) ?? ''
  const match = text.match(/\d+/)
  if (!match) throw new Error(`attendee-count has no number: "${text}"`)
  return Number(match[0])
}

test('mark attending', async ({ page }) => {
  const user = await createTestUser('Goer')
  await saveProfile(user, ['React'])
  await signInUI(page, user)

  await page.goto('/hackathons')
  // Only this test attends Hack Western (see tests/helpers/hackathons.ts), so the count is stable.
  const card = page.getByTestId('hackathon-card').filter({ hasText: E2E_COUNT_HACKATHON })
  await expect(card).toHaveCount(1)
  const toggle = card.getByTestId('attend-toggle')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  const before = await countIn(card)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(card.getByTestId('attendee-count')).toContainText(String(before + 1))

  await page.reload()
  const reloaded = page.getByTestId('hackathon-card').filter({ hasText: E2E_COUNT_HACKATHON })
  await expect(reloaded.getByTestId('attend-toggle')).toHaveAttribute('aria-pressed', 'true')
  expect(await countIn(reloaded)).toBe(before + 1)
})
