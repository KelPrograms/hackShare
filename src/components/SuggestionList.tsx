'use client'
import { useState } from 'react'
import Link from 'next/link'
import type { Suggestion } from '@/shared/api/matching'
import type { Direction } from '@/shared/api/teams'
import { useApiAction } from './useApiAction'

/** Owner-only list of ranked candidates, e.g. "Amira K. · Covers Backend · Node, Postgres [Invite]". */
export function SuggestionList({ teamId, suggestions }: { teamId: string; suggestions: Suggestion[] }) {
  if (suggestions.length === 0) {
    return (
      <p className="text-[15px] text-muted">
        No one attending this hackathon covers your open roles yet. Check back as more people sign up.
      </p>
    )
  }
  return (
    <ol className="flex flex-col gap-2">
      {suggestions.map((s) => (
        <SuggestionRow key={s.profileId} teamId={teamId} s={s} />
      ))}
    </ol>
  )
}

function SuggestionRow({ teamId, s }: { teamId: string; s: Suggestion }) {
  const { run, busy, error } = useApiAction()
  // Optimistic "Invited" right after a successful invite, until the refreshed server data arrives; each new
  // Suggestion from the server (a new object after router.refresh()) replaces the guess with the truth.
  const [optimistic, setPending] = useState<Direction | null>(null)
  const [seen, setSeen] = useState(s)
  if (seen !== s) {
    setSeen(s)
    setPending(null)
  }
  const pending = s.pending ?? optimistic
  const [choosing, setChoosing] = useState(false)

  const roles = s.coveredRoles.map((r) => r.roleName).join(', ')
  const skills = s.coveredRoles.flatMap((r) => r.skills).join(', ')

  async function invite(roleId: number) {
    const ok = await run(`/api/teams/${teamId}/invites`, { method: 'POST', body: { candidateId: s.profileId, roleId } })
    if (ok !== undefined) {
      setPending('invite')
      setChoosing(false)
    }
  }

  return (
    <li
      data-testid="suggestion"
      className="flex flex-col gap-2 rounded-[12px] border border-line bg-card px-4 py-3"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="m-0 min-w-0 flex-1 text-[15px]">
          <Link href={`/u/${s.profileId}`} className="font-medium hover:underline">
            {s.displayName}
          </Link>
          {s.school && <span className="text-muted"> ({s.school})</span>}
          {' · '}
          <span data-testid="suggestion-covers">
            Covers {roles} · {skills}
          </span>
        </p>
        {pending === 'invite' && (
          <span data-testid="suggestion-pending" className="text-[15px] font-medium text-accent">
            Invited
          </span>
        )}
        {pending === 'request' && (
          <span data-testid="suggestion-pending" className="text-[15px] font-medium text-accent">
            Requested
          </span>
        )}
        {pending === null && !choosing && (
          <button
            type="button"
            disabled={busy}
            // One covered role → invite for it; several → let the owner pick which one.
            onClick={() => (s.coveredRoles.length === 1 ? invite(s.coveredRoles[0].roleId) : setChoosing(true))}
            data-testid="suggestion-invite"
            className="btn-primary"
          >
            Invite
          </button>
        )}
        {pending === null && choosing && (
          <div className="flex flex-wrap items-center gap-2 text-[15px]">
            <span className="text-muted">Invite as</span>
            {s.coveredRoles.map((r) => (
              <button
                key={r.roleId}
                type="button"
                disabled={busy}
                onClick={() => invite(r.roleId)}
                data-testid="suggestion-role"
                className="btn-secondary"
              >
                {r.roleName}
              </button>
            ))}
            <button type="button" onClick={() => setChoosing(false)} className="nav-link text-xs">
              Cancel
            </button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" data-testid="form-error" className="m-0 text-[15px] text-[#b3261e]">
          {error}
        </p>
      )}
    </li>
  )
}
