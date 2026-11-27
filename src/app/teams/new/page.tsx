import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { listHackathons } from '@/server/hackathons'
import { listRoles } from '@/server/profiles'
import { PageHead } from '@/components/PageHead'
import { TeamForm } from '@/components/TeamForm'

export const metadata: Metadata = { title: 'New team · Team Finder' }

export default function NewTeamPage({ searchParams }: PageProps<'/teams/new'>) {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <PageHead title="Create a team" lead="Say what you’re building and which roles you still need. Matching starts right away." />
      <Suspense fallback={<p className="muted">Loading…</p>}>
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
      <p className="text-muted">
        Mark a hackathon as attending first, then create a team for it.{' '}
        <Link href="/hackathons" className="link">
          Browse hackathons
        </Link>
      </p>
    )
  }
  return (
    <div className="card max-w-3xl">
    <TeamForm
      hackathons={attending.map((h) => ({ id: h.id, name: h.name, maxTeamSize: h.maxTeamSize }))}
      roles={roles}
      defaultHackathonId={preselect}
    />
    </div>
  )
}
