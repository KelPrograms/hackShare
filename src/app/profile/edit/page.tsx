import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/server/auth'
import { getMe, listSkills } from '@/server/profiles'
import { ProfileForm } from '@/components/ProfileForm'

export const metadata: Metadata = { title: 'Edit profile · Team Finder' }

export default function EditProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 py-10">
      <h1 className="text-2xl font-semibold">Your profile</h1>
      {/* With cacheComponents on, anything that reads the session must sit inside <Suspense>. */}
      <Suspense fallback={<p className="text-zinc-500">Loading your profile…</p>}>
        <EditProfile />
      </Suspense>
    </div>
  )
}

async function EditProfile() {
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const [{ profile }, skills] = await Promise.all([getMe(user), listSkills()])
  return <ProfileForm profile={profile} skills={skills} />
}
