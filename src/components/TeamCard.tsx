import Link from 'next/link'
import type { TeamSummary } from '@/shared/api/teams'

/** One team in a list: name, size and the roles it still needs. */
export function TeamCard({ team }: { team: TeamSummary }) {
  const full = team.memberCount >= team.maxTeamSize
  return (
    <li data-testid="team-card" className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-baseline justify-between gap-3">
        <Link href={`/teams/${team.id}`} className="font-semibold hover:underline">
          {team.name}
        </Link>
        <span className="text-sm text-zinc-500">
          {team.memberCount}/{team.maxTeamSize} members{full && ' · full'}
        </span>
      </div>
      {team.openRoles.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-zinc-500">Needs</span>
          {team.openRoles.map((r) => (
            <span key={r.id} data-testid="open-role" className="chip">
              {r.roleName}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-zinc-500">No open roles</p>
      )}
    </li>
  )
}
