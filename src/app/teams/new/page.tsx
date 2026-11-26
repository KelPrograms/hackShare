import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { listHackathons } from '@/server/hackathons'
import { listRoles } from '@/server/profiles'
import { TeamForm } from '@/components/TeamForm'

export const metadata: Metadata = { title: 'New team · Team Finder' }

export default function NewTeamPage({ searchParams }: PageProps<'/teams/new'>) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-10">
      <h1 className="text-2xl font-semibold">Create a team</h1>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <NewTeam searchParams={searchParams} />
      </Suspense>
    </div>
  )
}

async function NewTeam({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [user, query] = await Promise.all([getCurrentUser(), searchParams])
  if (!user) redirect('/signin')
  const [hackathons, roles] = await Promise.all([listHackathons(user.id), listRoles()])
  // Only hackathons you attend can have your team (the server checks this too: 409 not_attending).
  const attending = hackathons.filter((h) => h.attending)
  const preselect = typeof query.hackathon === 'string' ? query.hackathon : null

  if (attending.length === 0) {
    return (
      <p className="text-zinc-600 dark:text-zinc-400">
        Mark a hackathon as attending first, then create a team for it.{' '}
        <Link href="/hackathons" className="link">
          Browse hackathons
        </Link>
      </p>
    )
  }
  return (
    <TeamForm
      hackathons={attending.map((h) => ({ id: h.id, name: h.name, maxTeamSize: h.maxTeamSize }))}
      roles={roles}
      defaultHackathonId={preselect}
    />
  )
}
