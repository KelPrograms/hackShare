import { test, expect } from '@playwright/test'
import { signInUI } from '../helpers/api'
import { SHARED_HACKATHONS } from '../helpers/hackathons'
import { newAttendee } from '../helpers/teams'

test('owner accepts a request', async ({ browser }, testInfo) => {
  const hackathon = SHARED_HACKATHONS[1]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const { user: candidate } = await newAttendee('Candidate', hackathon, ['Node'])
  const teamName = `E2E Team ${owner.displayName}`

  // Two separate browser sessions: one for the owner, one for the candidate.
  const baseURL = testInfo.project.use.baseURL
  const ownerContext = await browser.newContext({ baseURL })
  const candidateContext = await browser.newContext({ baseURL })
  const ownerPage = await ownerContext.newPage()
  const candidatePage = await candidateContext.newPage()

  try {
    // The owner creates a team that needs a Backend person.
    await signInUI(ownerPage, owner)
    await ownerPage.goto(`/teams/new?hackathon=${hackathonId}`)
    await ownerPage.getByTestId('team-name').fill(teamName)
    await ownerPage.getByTestId('team-owner-role').selectOption({ label: 'Frontend' })
    await ownerPage.getByTestId('team-open-role-select').selectOption({ label: 'Backend' })
    await ownerPage.getByTestId('team-add-role').click()
    await expect(ownerPage.getByTestId('new-open-role')).toHaveText([/Backend/])
    await ownerPage.getByTestId('team-create').click()
    await ownerPage.waitForURL(/\/teams\/[0-9a-f-]{36}$/)
    const teamPath = new URL(ownerPage.url()).pathname
    await expect(ownerPage.getByTestId('team-title')).toHaveText(teamName)
    await expect(ownerPage.getByTestId('open-role').filter({ hasText: 'Backend' })).toHaveCount(1)

    // The candidate asks to join as Backend (the only open role).
    await signInUI(candidatePage, candidate)
    await candidatePage.goto(teamPath)
    await expect(candidatePage.getByTestId('request-join')).toContainText('Backend')
    await candidatePage.getByTestId('request-join').click()
    await expect(candidatePage.getByTestId('viewer-pending')).toBeVisible()

    // The owner sees it in the inbox (and the nav badge counts it) and accepts.
    await ownerPage.goto('/inbox')
    await expect(ownerPage.getByTestId('inbox-count')).toHaveText('1')
    const item = ownerPage
      .getByTestId('inbox-incoming')
      .getByTestId('inbox-item')
      .filter({ hasText: candidate.displayName })
    await expect(item).toHaveCount(1)
    await expect(item).toHaveAttribute('data-status', 'pending')
    await item.getByTestId('request-accept').click()
    await expect(item).toHaveCount(0)

    // The candidate's team page now lists them as the Backend member, and Backend is no longer open.
    await candidatePage.goto(teamPath)
    const member = candidatePage.getByTestId('team-member').filter({ hasText: candidate.displayName })
    await expect(member).toHaveCount(1)
    await expect(member).toContainText('Backend')
    await expect(candidatePage.getByTestId('open-role').filter({ hasText: 'Backend' })).toHaveCount(0)
    await expect(candidatePage.getByTestId('request-join')).toHaveCount(0)
  } finally {
    await ownerContext.close()
    await candidateContext.close()
  }
})
