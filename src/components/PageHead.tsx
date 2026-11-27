import type { ReactNode } from 'react'

type Props = {
  title: ReactNode
  lead?: ReactNode
  eyebrow?: ReactNode // one quiet line above the h1 (a back link, the hackathon's name)
  actions?: ReactNode // at most two buttons, on the right from 640px
  testId?: string // data-testid for the h1 (e.g. team-title, profile-name)
}

/**
 * Every app screen's heading block. It enters once on load like the landing hero: the h1 rises whole out of
 * a mask, then the line under it fades up. CSS only; under reduced motion it simply stands.
 */
export function PageHead({ title, lead, eyebrow, actions, testId }: Props) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="page-head min-w-0">
        {eyebrow && <div className="enter-up label" style={{ ['--d' as string]: '0ms' }}>{eyebrow}</div>}
        <h1 data-testid={testId}>
          <span className="enter-mask">
            <span className="enter-line">{title}</span>
          </span>
        </h1>
        {lead && <p className="enter-up">{lead}</p>}
      </div>
      {actions && <div className="enter-up flex shrink-0 flex-wrap gap-3">{actions}</div>}
    </header>
  )
}
