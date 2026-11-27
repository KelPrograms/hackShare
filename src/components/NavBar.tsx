import Link from 'next/link'
import { getCurrentUser } from '@/server/auth'
import { getMe } from '@/server/profiles'
import { getInbox } from '@/server/joinRequests'
import { listRooms } from '@/server/chat'
import { SignOutButton } from './SignOutButton'

/** The brand link alone; also the loading fallback while the signed-in part streams in. */
export function NavShell({ children }: { children?: React.ReactNode }) {
  return (
    // An opaque bar with one hairline, the same at every scroll depth (no blur, shrink or colour flip).
    <header className="sticky top-0 z-20 border-b border-line bg-bg">
      <nav className="wrap flex h-[var(--nav)] items-center gap-6" aria-label="Main">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-[20px] font-medium tracking-[-0.02em]">
          <span
            aria-hidden
            className="grid h-7 w-7 place-items-center rounded-[8px] bg-ink text-[15px] font-semibold text-bg"
          >
            T
          </span>
          Team Finder
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-5">{children}</div>
      </nav>
    </header>
  )
}

/** Site navigation. Reads the session, so the layout renders it inside <Suspense>. */
export async function NavBar() {
  const user = await getCurrentUser()
  if (!user) {
    return (
      <NavShell>
        <Link href="/signin" className="nav-link">
          Sign in
        </Link>
        <Link href="/signup" className="btn-primary">
          Create your profile
        </Link>
      </NavShell>
    )
  }

  const [{ profile }, inbox, rooms] = await Promise.all([getMe(user), getInbox(user.id), listRooms(user.id)])
  const waiting = inbox.incoming.length // requests and invites waiting on my decision
  const unread = rooms.reduce((sum, r) => sum + r.unreadCount, 0) // unread chat messages across all rooms
  return (
    <NavShell>
      <Link href="/hackathons" className="nav-link">
        Hackathons
      </Link>
      <Link href="/chat" className="nav-link gap-1.5" data-testid="nav-chat">
        Chat
        {unread > 0 && (
          <span data-testid="chat-unread" className="badge">
            {unread}
          </span>
        )}
      </Link>
      <Link href="/inbox" className="nav-link gap-1.5" data-testid="nav-inbox">
        Inbox
        {waiting > 0 && (
          <span data-testid="inbox-count" className="badge">
            {waiting}
          </span>
        )}
      </Link>
      <span aria-hidden className="hidden h-5 w-px bg-line md:block" />
      {profile ? (
        <Link href={`/u/${user.id}`} className="nav-link hidden text-ink sm:inline-flex" data-testid="nav-user">
          {profile.displayName}
        </Link>
      ) : (
        <span className="hidden truncate text-[15px] text-muted sm:inline" data-testid="nav-user">
          {user.email}
        </span>
      )}
      <Link href="/profile/edit" className="nav-link hidden md:inline-flex">
        Edit profile
      </Link>
      <SignOutButton />
    </NavShell>
  )
}
