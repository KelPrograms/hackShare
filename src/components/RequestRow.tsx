'use client'
import Link from 'next/link'
import type { JoinRequest } from '@/shared/api/teams'
import { useApiAction } from './useApiAction'
import { DirectMessageButton } from './chat/DirectMessageButton'

type Props = {
  item: JoinRequest
  // incoming: waiting on my decision (Accept/Decline). outgoing: I started it (Cancel while pending).
  side: 'incoming' | 'outgoing'
  testId?: string
}

/** Describes a request or invite from the viewer's side, e.g. "Amira wants to join Sunday Shippers as Backend". */
function describe(item: JoinRequest, side: Props['side']) {
  const team = (
    <Link href={`/teams/${item.teamId}`} className="font-medium hover:underline">
      {item.teamName}
    </Link>
  )
  const person = (
    <Link href={`/u/${item.candidateId}`} className="font-medium hover:underline">
      {item.candidateName}
    </Link>
  )
  const role = <span className="font-medium">{item.roleName}</span>
  if (item.direction === 'request') {
    return side === 'incoming' ? (
      <>
        {person} wants to join {team} as {role}
      </>
    ) : (
      <>
        You asked to join {team} as {role}
      </>
    )
  }
  return side === 'incoming' ? (
    <>
      {team} invited you to join as {role}
    </>
  ) : (
    <>
      {team} invited {person} as {role}
    </>
  )
}

const STATUS_STYLE: Record<JoinRequest['status'], string> = {
  pending: 'text-amber-600',
  accepted: 'text-emerald-600',
  declined: 'text-red-600',
  cancelled: 'text-zinc-500',
}

/** One join request or invite with the actions the viewer may take on it. */
export function RequestRow({ item, side, testId = 'inbox-item' }: Props) {
  const { run, busy, error } = useApiAction()
  const act = (action: 'accept' | 'decline' | 'cancel') =>
    run(`/api/join-requests/${item.id}/${action}`, { method: 'POST' })
  const pending = item.status === 'pending'
  // The owner's side: a request sent to my team, or an invite my team sent. Otherwise I'm the candidate.
  const iAmOwner = (item.direction === 'request') === (side === 'incoming')

  return (
    <li
      data-testid={testId}
      data-status={item.status}
      className="flex flex-col gap-2 rounded-md border border-zinc-200 px-3 py-2 dark:border-zinc-800"
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-sm">{describe(item, side)}</p>
        {/* A direct room exists for any request/invite between the pair, whatever its status. */}
        <DirectMessageButton
          teamId={item.teamId}
          candidateId={iAmOwner ? item.candidateId : undefined}
          label={iAmOwner ? 'Message candidate' : 'Message owner'}
        />
        {pending && side === 'incoming' && (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => act('accept')}
              data-testid="request-accept"
              className="btn-primary py-1.5"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => act('decline')}
              data-testid="request-decline"
              className="btn-secondary py-1.5"
            >
              Decline
            </button>
          </div>
        )}
        {pending && side === 'outgoing' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act('cancel')}
            data-testid="request-cancel"
            className="btn-secondary py-1.5"
          >
            Cancel
          </button>
        )}
        {!pending && (
          <span data-testid="request-status" className={`text-xs font-medium uppercase ${STATUS_STYLE[item.status]}`}>
            {item.status}
          </span>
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
