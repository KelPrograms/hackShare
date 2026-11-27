'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PROFILE_LIMITS, type Profile, type ProfileInput, type Skill } from '@/shared/api/profiles'
import { apiFetch, ApiClientError } from './apiFetch'
import { SkillPicker } from './SkillPicker'

type Props = { profile: Profile | null; skills: Skill[] }

/** Edits the signed-in user's profile and saves it with PUT /api/profile. */
export function ProfileForm({ profile, skills }: Props) {
  const router = useRouter()
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '')
  const [school, setSchool] = useState(profile?.school ?? '')
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl ?? '')
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolioUrl ?? '')
  const [bio, setBio] = useState(profile?.bio ?? '')
  const [skillIds, setSkillIds] = useState<number[]>(profile?.skills.map((s) => s.id) ?? [])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    // Empty strings are fine: the server stores them as null ("cleared").
    const input: ProfileInput = { displayName, school, githubUrl, portfolioUrl, bio, skillIds }
    try {
      const saved = await apiFetch<Profile>('/api/profile', { method: 'PUT', body: input })
      router.push(`/u/${saved.id}`)
      router.refresh() // re-render Server Components (the nav shows the new display name)
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not save your profile. Try again.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Display name
        <input
          required
          maxLength={PROFILE_LIMITS.displayName}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          data-testid="profile-display-name"
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        School
        <input
          maxLength={PROFILE_LIMITS.school}
          value={school}
          onChange={(e) => setSchool(e.target.value)}
          data-testid="profile-school"
          className="input"
        />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-[14px] font-medium">
          GitHub URL
          <input
            type="url"
            placeholder="https://github.com/you"
            maxLength={PROFILE_LIMITS.url}
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            data-testid="profile-github"
            className="input"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[14px] font-medium">
          Portfolio URL
          <input
            type="url"
            placeholder="https://you.dev"
            maxLength={PROFILE_LIMITS.url}
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
            data-testid="profile-portfolio"
            className="input"
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Bio
        <textarea
          rows={4}
          maxLength={PROFILE_LIMITS.bio}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          data-testid="profile-bio"
          className="input"
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[14px] font-medium">Skills</legend>
        <SkillPicker skills={skills} selectedIds={skillIds} onChange={setSkillIds} max={PROFILE_LIMITS.skills} />
      </fieldset>
      {error && (
        <p role="alert" data-testid="form-error" className="m-0 text-[15px] text-[#b3261e]">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} data-testid="profile-save" className="btn-primary self-start">
        {busy ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  )
}
