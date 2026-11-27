import { test, expect, type Browser, type BrowserContext, type Page, type TestInfo } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { signInUI } from '../helpers/api'
import { post, teamRoom } from '../helpers/chat'
import { SHARED_HACKATHONS } from '../helpers/hackathons'
import { decide, makeTeam, newAttendee, requestJoin } from '../helpers/teams'
import type { TestUser } from '../helpers/users'

// Realtime needs a little more room than the default 10 s expect timeout on a busy dev machine.
const LIVE = { timeout: 15_000 }
// Each test creates users and a team, then signs in two browsers: ~30–40 s of setup on the dev server
// before the chat checks even start, so the file gets 120 s per test instead of the project's 60 s.
test.describe.configure({ timeout: 120_000 })

type Session = { user: TestUser; context: BrowserContext; page: Page }

/** A team with owner A and member B, each signed in in their own browser context. */
async function teamPair(browser: Browser, testInfo: TestInfo, hackathon: string) {
  const { user: a, hackathonId } = await newAttendee('ChatA', hackathon)
  const { user: b } = await newAttendee('ChatB', hackathon)
  const team = await makeTeam(a, { hackathonId, openRoles: ['Backend'] })
  expect((await decide(a, (await requestJoin(b, team.id, 'Backend')).id, 'accept')).status()).toBe(200)
  const roomId = (await teamRoom(a, team.id)).id
  const A = await session(browser, testInfo, a)
  const B = await session(browser, testInfo, b)
  return { team, roomId, A, B }
}

async function session(browser: Browser, testInfo: TestInfo, user: TestUser): Promise<Session> {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()
  await signInUI(page, user)
  return { user, context, page }
}

async function closeAll(...sessions: Session[]) {
  for (const s of sessions) await s.context.close().catch(() => {})
}

/** Opens a room and waits until presence has synced (my own name shows in the online list). */
async function openRoom(s: Session, roomId: string) {
  await s.page.goto(`/chat/${roomId}`)
  await expect(s.page.getByTestId('online-user').filter({ hasText: s.user.displayName })).toBeVisible(LIVE)
}

async function send(s: Session, body: string) {
  await s.page.getByTestId('composer-input').fill(body)
  await s.page.getByTestId('composer-send').click()
}

const messagesWith = (page: Page, text: string) => page.getByTestId('message').filter({ hasText: text })

// Next.js keeps the previous page mounted but hidden after a client-side navigation (for instant back),
// so a room can appear twice in the DOM. Only the visible list is what the user sees.
const roomItem = (page: Page, roomId: string) =>
  page.locator(`[data-testid=room-item][data-room-id="${roomId}"]`).filter({ visible: true })

test('live message', async ({ browser }, testInfo) => {
  const { roomId, A, B } = await teamPair(browser, testInfo, SHARED_HACKATHONS[0])
  try {
    await openRoom(A, roomId)
    await openRoom(B, roomId)
    const text = `hello ${randomUUID().slice(0, 8)}`
    await send(B, text)
    // A sees it without reloading.
    await expect(messagesWith(A.page, text)).toHaveCount(1, { timeout: 5_000 })
    await expect(messagesWith(A.page, text)).toContainText(B.user.displayName)
    // B sees their own message once (the POST reply and the Realtime echo are de-duplicated).
    await expect(messagesWith(B.page, text)).toHaveCount(1)
  } finally {
    await closeAll(A, B)
  }
})

test('typing and presence', async ({ browser }, testInfo) => {
  const { roomId, A, B } = await teamPair(browser, testInfo, SHARED_HACKATHONS[1])
  try {
    await openRoom(A, roomId)
    await openRoom(B, roomId)
    await expect(A.page.getByTestId('online-user').filter({ hasText: B.user.displayName })).toBeVisible(LIVE)

    await B.page.getByTestId('composer-input').pressSequentially('typing something', { delay: 50 })
    await expect(A.page.getByTestId('typing-indicator')).toContainText(`${B.user.displayName} is typing`, LIVE)
    // Typing stops → the indicator disappears (3 s after the last event).
    await expect(A.page.getByTestId('typing-indicator')).toHaveCount(0, LIVE)

    // B leaves → B drops out of A's online list.
    await B.page.close()
    await expect(A.page.getByTestId('online-user').filter({ hasText: B.user.displayName })).toHaveCount(0, LIVE)
  } finally {
    await closeAll(A, B)
  }
})

test('unread badge', async ({ browser }, testInfo) => {
  const { roomId, A, B } = await teamPair(browser, testInfo, SHARED_HACKATHONS[2])
  try {
    // A opens the room once (read marker set), then sits on the chat list with no room open.
    await openRoom(A, roomId)
    await A.page.goto('/chat')
    const item = roomItem(A.page, roomId)
    await expect(item).toBeVisible()
    await expect(item.getByTestId('room-unread')).toHaveCount(0)

    await post(B.user, roomId, 'unread one')
    await post(B.user, roomId, 'unread two')
    // The list re-fetches every 5 s, so the badge appears without a reload.
    await expect(item.getByTestId('room-unread')).toHaveText('2', LIVE)

    // Opening the room marks it read (POST /read shortly after it opens); wait for that before leaving.
    const marked = A.page.waitForResponse(
      (r) => r.url().endsWith(`/api/rooms/${roomId}/read`) && r.request().method() === 'POST',
    )
    await item.click()
    await A.page.waitForURL(`**/chat/${roomId}`)
    expect((await marked).status()).toBe(204)
    await expect(messagesWith(A.page, 'unread two')).toBeVisible()
    await expect(roomItem(A.page, roomId)).toHaveAttribute('aria-current', 'page')
    await expect(roomItem(A.page, roomId).getByTestId('room-unread')).toHaveCount(0)
    // After the read marker is saved, the badge stays gone on the list too.
    await expect
      .poll(async () => {
        await A.page.goto('/chat')
        return roomItem(A.page, roomId).getByTestId('room-unread').count()
      }, LIVE)
      .toBe(0)
  } finally {
    await closeAll(A, B)
  }
})

test('history on scroll', async ({ browser }, testInfo) => {
  test.setTimeout(150_000) // 40 messages are posted first
  const { roomId, A, B } = await teamPair(browser, testInfo, SHARED_HACKATHONS[3])
  try {
    for (let n = 1; n <= 40; n++) await post(B.user, roomId, `history #${n}`)
    await openRoom(A, roomId)
    const all = A.page.getByTestId('message')
    await expect(all).toHaveCount(30)
    await expect(all.last()).toContainText('history #40') // newest at the bottom
    await expect(messagesWith(A.page, 'history #10')).toHaveCount(0)

    await A.page.getByTestId('load-older').click()
    await expect(all).toHaveCount(40)
    await expect(all.first()).toContainText('history #1')
    await expect(A.page.getByTestId('load-older')).toHaveCount(0) // nothing older left
  } finally {
    await closeAll(A, B)
  }
})

test('catch-up after reconnect', async ({ browser }, testInfo) => {
  // Review Focus 2: a message sent while A is offline appears after A reconnects, exactly once.
  const { roomId, A, B } = await teamPair(browser, testInfo, SHARED_HACKATHONS[0])
  // context.setOffline() doesn't close an open WebSocket, so the message could still arrive over the old
  // socket and the catch-up path would never run. Instead, route A's Realtime socket through Playwright:
  // the test can then drop it and refuse reconnects until the message has been sent.
  const sockets: { close: () => Promise<void> }[] = []
  let refuseReconnect = false
  await A.context.routeWebSocket(/\/realtime\/v1\/websocket/, async (ws) => {
    if (refuseReconnect) {
      await ws.close({ code: 1001, reason: 'test: offline' })
      return
    }
    const server = ws.connectToServer()
    sockets.push({ close: async () => { await ws.close({ code: 1001, reason: 'test: offline' }); await server.close() } })
  })
  try {
    await openRoom(A, roomId)
    await openRoom(B, roomId)
    expect(sockets.length).toBeGreaterThan(0) // A's Realtime socket really goes through the route

    // A drops off: the live socket closes and every reconnect attempt is refused.
    refuseReconnect = true
    await Promise.all(sockets.splice(0).map((s) => s.close()))
    await A.context.setOffline(true)
    const text = `while you were away ${randomUUID().slice(0, 8)}`
    await send(B, text)
    await expect(messagesWith(B.page, text)).toHaveCount(1)
    await expect(messagesWith(A.page, text)).toHaveCount(0) // A really missed it

    // A comes back: reconnects are allowed again, and only the catch-up fetch can deliver the message.
    refuseReconnect = false
    await A.context.setOffline(false)
    await expect(messagesWith(A.page, text)).toHaveCount(1, { timeout: 20_000 })
    // Give any late Realtime echo or second catch-up time to (wrongly) add a duplicate.
    await A.page.waitForTimeout(3_000)
    await expect(messagesWith(A.page, text)).toHaveCount(1)
  } finally {
    await closeAll(A, B)
  }
})

test('candidate chats with owner before joining', async ({ browser }, testInfo) => {
  const hackathon = SHARED_HACKATHONS[1]
  const { user: owner, hackathonId } = await newAttendee('Owner', hackathon)
  const { user: candidate } = await newAttendee('Candidate', hackathon)
  const team = await makeTeam(owner, { hackathonId, openRoles: ['Backend'] })
  const teamRoomId = (await teamRoom(owner, team.id)).id
  await requestJoin(candidate, team.id, 'Backend')
  const C = await session(browser, testInfo, candidate)
  const O = await session(browser, testInfo, owner)
  try {
    // The candidate messages the owner from their pending request on the team page.
    await C.page.goto(`/teams/${team.id}`)
    await C.page.getByTestId('viewer-pending').getByTestId('message-direct').click()
    await C.page.waitForURL(/\/chat\/[0-9a-f-]{36}$/)
    const directId = new URL(C.page.url()).pathname.split('/').pop()!
    expect(directId).not.toBe(teamRoomId)
    await expect(C.page.getByTestId('online-user').filter({ hasText: candidate.displayName })).toBeVisible(LIVE)
    const text = `can I join? ${randomUUID().slice(0, 8)}`
    await send(C, text)
    await expect(messagesWith(C.page, text)).toHaveCount(1)

    // The owner finds it in their direct room.
    await O.page.goto('/chat')
    await roomItem(O.page, directId).click()
    await O.page.waitForURL(`**/chat/${directId}`)
    await expect(messagesWith(O.page, text)).toHaveCount(1)
    await expect(messagesWith(O.page, text)).toContainText(candidate.displayName)

    // The candidate can't open the team room before joining.
    await C.page.goto(`/chat/${teamRoomId}`)
    await expect(C.page.getByText('This page could not be found.')).toBeVisible()
    await expect(C.page.getByTestId('composer-input')).toHaveCount(0)
  } finally {
    await closeAll(C, O)
  }
})
