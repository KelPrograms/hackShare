import Link from 'next/link'
import { getCurrentUser } from '@/server/auth'
import { getMe } from '@/server/profiles'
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

  const { profile } = await getMe(user)
  return (
    <NavShell>
      <Link href="/hackathons" className="nav-link">
        Hackathons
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
