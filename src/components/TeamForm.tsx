'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Role } from '@/shared/api/profiles'
import { TEAM_LIMITS, type Team, type TeamInput } from '@/shared/api/teams'
import { apiFetch, ApiClientError } from './apiFetch'
import { RoleSelect } from './RoleSelect'

type HackathonChoice = { id: string; name: string; maxTeamSize: number }
type Props = { hackathons: HackathonChoice[]; roles: Role[]; defaultHackathonId: string | null }

/** Create-a-team form: hackathon, name, description, the owner's own role and the roles still needed. */
export function TeamForm(props: Props) {
  // The page only renders the form for attendees, but never crash on an empty list.
  if (props.hackathons.length === 0 || props.roles.length === 0) {
    return <p className="muted m-0">There’s nothing to create a team for yet: mark a hackathon as attending first.</p>
  }
  return <TeamFormFields {...props} />
}

function TeamFormFields({ hackathons, roles, defaultHackathonId }: Props) {
  const router = useRouter()
  const initial = hackathons.find((h) => h.id === defaultHackathonId) ?? hackathons[0]
  const [hackathonId, setHackathonId] = useState(initial.id)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [ownerRoleId, setOwnerRoleId] = useState(roles[0].id)
  const [nextRoleId, setNextRoleId] = useState(roles[0].id)
  const [openRoleIds, setOpenRoleIds] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const maxTeamSize = hackathons.find((h) => h.id === hackathonId)?.maxTeamSize ?? 4
  // The owner takes one seat, so at most maxTeamSize - 1 open roles (the server enforces this too).
  const maxOpen = Math.min(maxTeamSize - 1, TEAM_LIMITS.openRoles)
  const roleName = (id: number) => roles.find((r) => r.id === id)?.name ?? '?'

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const input: TeamInput = { hackathonId, name, description, ownerRoleId, openRoleIds }
    try {
      const team = await apiFetch<Team>('/api/teams', { method: 'POST', body: input })
      router.push(`/teams/${team.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not create the team. Try again.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Hackathon
        <select
          value={hackathonId}
          onChange={(e) => setHackathonId(e.target.value)}
          data-testid="team-hackathon"
          className="input"
        >
          {hackathons.map((h) => (
            <option key={h.id} value={h.id}>
              {h.name} (teams up to {h.maxTeamSize})
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Team name
        <input
          required
          maxLength={TEAM_LIMITS.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          data-testid="team-name"
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        What are you building?
        <textarea
          rows={3}
          maxLength={TEAM_LIMITS.description}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          data-testid="team-description"
          className="input"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-[14px] font-medium">
        Your role
        <RoleSelect roles={roles} value={ownerRoleId} onChange={setOwnerRoleId} label="Your role" testId="team-owner-role" />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[14px] font-medium">
          Roles you still need ({openRoleIds.length}/{maxOpen})
        </legend>
        <div className="flex flex-wrap gap-2">
          {openRoleIds.length === 0 && <p className="text-[15px] text-muted">None yet.</p>}
          {openRoleIds.map((id, i) => (
            <span key={i} data-testid="new-open-role" className="chip chip-selected">
              {roleName(id)}
              <button
                type="button"
                aria-label={`Remove ${roleName(id)}`}
                onClick={() => setOpenRoleIds(openRoleIds.filter((_, j) => j !== i))}
                className="ml-1 opacity-70 hover:opacity-100"
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <RoleSelect
            roles={roles}
            value={nextRoleId}
            onChange={setNextRoleId}
            label="Role to add"
            testId="team-open-role-select"
          />
          <button
            type="button"
            disabled={openRoleIds.length >= maxOpen}
            onClick={() => setOpenRoleIds([...openRoleIds, nextRoleId])}
            data-testid="team-add-role"
            className="btn-secondary"
          >
            Add role
          </button>
        </div>
      </fieldset>
      {error && (
        <p role="alert" data-testid="form-error" className="m-0 text-[15px] text-[#b3261e]">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} data-testid="team-create" className="btn-primary self-start">
        {busy ? 'Creating…' : 'Create team'}
      </button>
    </form>
  )
}
