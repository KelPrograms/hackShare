import Link from 'next/link'
import { getCurrentUser } from '@/server/auth'
import { getMe } from '@/server/profiles'
import { getInbox } from '@/server/joinRequests'
import { listRooms } from '@/server/chat'
import { SignOutButton } from './SignOutButton'

/** The brand link alone; also the loading fallback while the signed-in part streams in. */
export function NavShell({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b border-zinc-200 bg-white/80 dark:border-zinc-800 dark:bg-zinc-950/80">
      <nav className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
        <Link href="/" className="font-semibold tracking-tight">
          Team Finder
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">{children}</div>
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
        <Link href="/signup" className="btn-primary py-1.5">
          Sign up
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
      <Link href="/chat" className="nav-link" data-testid="nav-chat">
        Chat
        {unread > 0 && (
          <span data-testid="chat-unread" className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs text-white">
            {unread}
          </span>
        )}
      </Link>
      <Link href="/inbox" className="nav-link" data-testid="nav-inbox">
        Inbox
        {waiting > 0 && (
          <span data-testid="inbox-count" className="ml-1 rounded-full bg-red-600 px-1.5 py-0.5 text-xs text-white">
            {waiting}
          </span>
        )}
      </Link>
      {profile ? (
        <Link href={`/u/${user.id}`} className="nav-link font-medium" data-testid="nav-user">
          {profile.displayName}
        </Link>
      ) : (
        <span className="text-zinc-500" data-testid="nav-user">
          {user.email}
        </span>
      )}
      <Link href="/profile/edit" className="nav-link">
        Edit profile
      </Link>
      <SignOutButton />
    </NavShell>
  )
}
