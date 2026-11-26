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
      <p className="text-sm text-zinc-500">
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
  // Set right after a successful invite so the row flips to "Invited" before the refresh arrives.
  const [pending, setPending] = useState<Direction | null>(s.pending)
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
      className="flex flex-col gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-sm">
          <Link href={`/u/${s.profileId}`} className="font-medium hover:underline">
            {s.displayName}
          </Link>
          {s.school && <span className="text-zinc-500"> ({s.school})</span>}
          {' · '}
          <span data-testid="suggestion-covers">
            Covers {roles} · {skills}
          </span>
        </p>
        {pending === 'invite' && (
          <span data-testid="suggestion-pending" className="text-sm font-medium text-amber-600">
            Invited
          </span>
        )}
        {pending === 'request' && (
          <span data-testid="suggestion-pending" className="text-sm font-medium text-amber-600">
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
            className="btn-primary py-1.5"
          >
            Invite
          </button>
        )}
        {pending === null && choosing && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-zinc-500">Invite as</span>
            {s.coveredRoles.map((r) => (
              <button
                key={r.roleId}
                type="button"
                disabled={busy}
                onClick={() => invite(r.roleId)}
                data-testid="suggestion-role"
                className="btn-secondary py-1.5"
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
        <p role="alert" data-testid="form-error" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  )
}
