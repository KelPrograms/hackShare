import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getProfile } from '@/server/profiles'
import type { Profile, Skill } from '@/shared/api/profiles'

export const metadata: Metadata = { title: 'Profile · Team Finder' }

// Profiles are visible to signed-in users only, matching GET /api/profiles/:id.
export default function ProfilePage({ params }: PageProps<'/u/[id]'>) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-10">
      <Suspense fallback={<p className="text-zinc-500">Loading profile…</p>}>
        <ProfileView params={params} />
      </Suspense>
    </div>
  )
}

// A malformed id can't match a profile; checking first avoids a database error on a bad uuid.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function ProfileView({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([getCurrentUser(), params])
  if (!user) redirect('/signin')
  if (!UUID.test(id)) notFound()
  const profile = await getProfile(id)
  if (!profile) notFound()
  return <ProfileCard profile={profile} isMe={profile.id === user.id} />
}

function ProfileCard({ profile, isMe }: { profile: Profile; isMe: boolean }) {
  const byRole = new Map<string, Skill[]>()
  for (const s of profile.skills) byRole.set(s.roleName, [...(byRole.get(s.roleName) ?? []), s])

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold" data-testid="profile-name">
            {profile.displayName}
          </h1>
          {profile.school && <p className="text-zinc-600 dark:text-zinc-400">{profile.school}</p>}
        </div>
        {isMe && (
          <Link href="/profile/edit" className="btn-secondary ml-auto">
            Edit profile
          </Link>
        )}
      </header>

      {(profile.githubUrl || profile.portfolioUrl) && (
        <div className="flex gap-4 text-sm">
          {profile.githubUrl && (
            <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" className="link">
              GitHub
            </a>
          )}
          {profile.portfolioUrl && (
            <a href={profile.portfolioUrl} target="_blank" rel="noopener noreferrer" className="link">
              Portfolio
            </a>
          )}
        </div>
      )}

      {profile.bio && <p className="whitespace-pre-line">{profile.bio}</p>}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Skills</h2>
        {profile.skills.length === 0 && <p className="text-sm text-zinc-500">No skills listed yet.</p>}
        {[...byRole.entries()].map(([role, skills]) => (
          <div key={role} className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs font-semibold uppercase text-zinc-500">{role}</span>
            {skills.map((s) => (
              <span key={s.id} className="chip" data-testid="profile-skill">
                {s.name}
              </span>
            ))}
          </div>
        ))}
      </section>
    </article>
  )
}
