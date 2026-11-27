import Link from 'next/link'
import type { TeamSummary } from '@/shared/api/teams'

/** One team in a list: name, size and the roles it still needs. The whole card opens the team. */
export function TeamCard({ team }: { team: TeamSummary }) {
  const full = team.memberCount >= team.maxTeamSize
  return (
    <li data-testid="team-card" className="card flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-3">
        <Link href={`/teams/${team.id}`} className="stretched text-[20px] font-medium tracking-[-0.02em]">
          {team.name}
        </Link>
        <span className="mono shrink-0 text-muted">
          {team.memberCount}/{team.maxTeamSize}
          {full && ' · full'}
        </span>
      </div>
      {team.openRoles.length > 0 ? (
        <div className="mt-auto flex flex-col gap-2">
          <span className="label">Still needed</span>
          <div className="flex flex-wrap gap-2">
            {team.openRoles.map((r) => (
              <span key={r.id} data-testid="open-role" className="chip chip-selected">
                {r.roleName}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted m-0 mt-auto">No open roles</p>
      )}
    </li>
  )
}
