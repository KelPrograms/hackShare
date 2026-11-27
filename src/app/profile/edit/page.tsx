import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getMe, listSkills } from '@/server/profiles'
import { PageHead } from '@/components/PageHead'
import { ProfileForm } from '@/components/ProfileForm'

export const metadata: Metadata = { title: 'Edit profile · Team Finder' }

export default function EditProfilePage() {
  return (
    <div className="wrap flex flex-col gap-10 py-16 max-sm:py-10">
      <PageHead title="Your profile" lead="Team owners see your skills next to the roles they still need." />
      {/* With cacheComponents on, anything that reads the session must sit inside <Suspense>. */}
      <Suspense fallback={<p className="muted">Loading your profile…</p>}>
        <EditProfile />
      </Suspense>
    </div>
  )
}

async function EditProfile() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const [{ profile }, skills] = await Promise.all([getMe(user), listSkills()])
  return (
    <div className="card max-w-3xl">
      <ProfileForm profile={profile} skills={skills} />
    </div>
  )
}
