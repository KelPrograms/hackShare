import type { Metadata } from 'next'
import { Suspense } from 'react'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getProfile } from '@/server/profiles'
import type { Profile, Skill } from '@/shared/api/profiles'
import { PageHead } from '@/components/PageHead'

export const metadata: Metadata = { title: 'Profile · Team Finder' }

// Profiles are visible to signed-in users only, matching GET /api/profiles/:id.
export default function ProfilePage({ params }: PageProps<'/u/[id]'>) {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <Suspense fallback={<p className="muted">Loading profile…</p>}>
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
    <article className="flex flex-col gap-10">
      <PageHead
        title={profile.displayName}
        testId="profile-name"
        lead={profile.school ?? undefined}
        actions={
          isMe ? (
            <Link href="/profile/edit" className="btn-secondary">
              Edit profile
            </Link>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="card flex flex-col gap-5 lg:col-span-7" aria-labelledby="skills-h">
          <h2 id="skills-h" className="section-title">
            Skills
          </h2>
          {profile.skills.length === 0 && <p className="muted m-0">No skills listed yet.</p>}
          {[...byRole.entries()].map(([role, skills]) => (
            <div key={role} className="flex flex-col gap-2 border-t border-line pt-4 first-of-type:border-0 first-of-type:pt-0">
              <span className="label">{role}</span>
              <div className="flex flex-wrap gap-2">
                {skills.map((s) => (
                  <span key={s.id} className="chip" data-testid="profile-skill">
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>

        <aside className="flex flex-col gap-6 lg:col-span-5">
          {profile.bio && (
            <section className="card" aria-labelledby="bio-h">
              <h2 id="bio-h" className="section-title">
                About
              </h2>
              <p className="mt-3 mb-0 whitespace-pre-line">{profile.bio}</p>
            </section>
          )}
          {(profile.githubUrl || profile.portfolioUrl) && (
            <section className="card flex flex-col gap-3" aria-labelledby="links-h">
              <h2 id="links-h" className="section-title">
                Links
              </h2>
              <div className="flex gap-6">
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
            </section>
          )}
        </aside>
      </div>
    </article>
  )
}
