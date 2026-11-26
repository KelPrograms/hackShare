import { test, expect } from '@playwright/test'
import { signInUI } from '../helpers/api'
import { SHARED_HACKATHONS } from '../helpers/hackathons'
import { makeTeam, newAttendee } from '../helpers/teams'

test('invite from suggestions', async ({ browser }, testInfo) => {
  const hackathon = SHARED_HACKATHONS[2]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'], name: `Match Team ${owner.displayName}` })
  const amira = (await newAttendee('Amira', hackathon, ['Node', 'Postgres', 'Docker'])).user
  const ben = (await newAttendee('Ben', hackathon, ['Python'])).user

  const baseURL = testInfo.project.use.baseURL
  const ownerContext = await browser.newContext({ baseURL })
  const candidateContext = await browser.newContext({ baseURL })
  const ownerPage = await ownerContext.newPage()
  const candidatePage = await candidateContext.newPage()

  try {
    // The owner sees Amira ranked above Ben, covering Backend with Node and Postgres (Docker is DevOps).
    // Other people attend this hackathon too, so only the order of this test's own users is compared.
    await signInUI(ownerPage, owner)
    await ownerPage.goto(`/teams/${team.id}`)
    const rows = ownerPage.getByTestId('suggestion')
    const amiraRow = rows.filter({ hasText: amira.displayName })
    const benRow = rows.filter({ hasText: ben.displayName })
    await expect(amiraRow).toHaveCount(1)
    await expect(benRow).toHaveCount(1)
    const texts = await rows.allTextContents()
    const amiraIndex = texts.findIndex((t) => t.includes(amira.displayName))
    const benIndex = texts.findIndex((t) => t.includes(ben.displayName))
    expect(amiraIndex).toBeLessThan(benIndex)
    await expect(amiraRow.getByTestId('suggestion-covers')).toHaveText('Covers Backend · Node, Postgres')

    // One covered role, so Invite sends the invite straight away.
    await amiraRow.getByTestId('suggestion-invite').click()
    await expect(amiraRow.getByTestId('suggestion-pending')).toHaveText('Invited')
    await expect(amiraRow.getByTestId('suggestion-invite')).toHaveCount(0)

    // The candidate sees the invite in their inbox and accepts it.
    await signInUI(candidatePage, amira)
    await candidatePage.goto('/inbox')
    const item = candidatePage.getByTestId('inbox-incoming').getByTestId('inbox-item').filter({ hasText: team.name })
    await expect(item).toHaveCount(1)
    await expect(item).toContainText('Backend')
    await item.getByTestId('request-accept').click()
    await expect(item).toHaveCount(0)

    // Amira is now a member, and the team needs nobody, so the owner has no suggestions left.
    await candidatePage.goto(`/teams/${team.id}`)
    await expect(candidatePage.getByTestId('team-member').filter({ hasText: amira.displayName })).toContainText('Backend')
    await ownerPage.reload()
    await expect(ownerPage.getByTestId('suggestion')).toHaveCount(0)
  } finally {
    await ownerContext.close()
    await candidateContext.close()
  }
})
