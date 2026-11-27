'use client'
import { useEffect, useState } from 'react'

const CYCLE_MS = 2800 // the triptych hero changes set every 2.8 s

/**
 * The hero's collage: three sets of Team Finder's own screens (matching, chat, requests) that take turns.
 * It's the page's one timed loop, so it has a pause button, and it rests on the first set under reduced motion.
 */
export function HeroCollage() {
  const [on, setOn] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (paused || reduced) return
    const t = setInterval(() => setOn((i) => (i + 1) % SETS.length), CYCLE_MS)
    return () => clearInterval(t)
  }, [paused, reduced])

  return (
    // The pictures are one role="img"; the pause button sits beside it (not inside), so assistive tech can reach it.
    <div className="collage enter-settle h-full min-h-[380px]">
      <div
        className="absolute inset-0"
        role="img"
        aria-label="Team Finder screens: suggested teammates for a team, its live team chat, and a join request with Accept and Decline"
      >
        {SETS.map((Set, i) => (
          <div key={i} className={`collage__set ${i === on ? 'is-on' : ''}`} aria-hidden={i !== on}>
            <Set />
          </div>
        ))}
      </div>
      {!reduced && (
        <button
          type="button"
          className="loop-pause"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? 'Play the screens' : 'Pause the screens'}
        >
          {paused ? (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" fill="currentColor" />
            </svg>
          )}
        </button>
      )}
    </div>
  )
}

const pos = (left: number, top: number, width: number, height?: number) => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  ...(height ? { height: `${height}%` } : {}),
})

function Chip({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[12px] font-medium ${dark ? 'bg-ink text-bg' : 'bg-surface'}`}>
      {children}
    </span>
  )
}

function Pill({ children, filled = false }: { children: React.ReactNode; filled?: boolean }) {
  return (
    <span
      className={`inline-flex h-7 items-center rounded-[6px] px-2.5 text-[12px] font-medium ${
        filled ? 'bg-accent text-accent-ink' : 'border border-line'
      }`}
    >
      {children}
    </span>
  )
}

/** Set 1: a team that needs Backend and Design, and the people who cover those roles. */
function MatchingSet() {
  return (
    <>
      <div className="collage__piece p-4" style={pos(4, 6, 50)}>
        <p className="label">Hack Western · 2 of 4 members</p>
        <p className="mt-1 text-[16px] font-medium">Sunday Shippers</p>
        <div className="mt-3 flex flex-col gap-1.5">
          <div className="flex justify-between"><span>Alex Rivera · owner</span><Chip>Frontend</Chip></div>
          <div className="flex justify-between"><span>Chloé</span><Chip>Data/ML</Chip></div>
        </div>
        <p className="label mt-3">Still needed</p>
        <div className="mt-1 flex gap-1.5"><Chip dark>Backend</Chip><Chip dark>Design</Chip></div>
      </div>
      <div className="collage__piece p-4" style={pos(40, 38, 56, 58)}>
        <p className="text-[14px] font-medium">Suggested teammates</p>
        <div className="mt-2 flex flex-col divide-y divide-line">
          {[
            ['Jamal', 'Backend · GraphQL, Node, Postgres', 'Invite'],
            ['Emma', 'Design · Figma, UX Research, Prototyping', 'Requested'],
            ['Amira Khalil', 'Backend · Node, Postgres', 'Invite'],
          ].map(([name, covers, state]) => (
            <div key={name} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{name}</p>
                <p className="truncate text-muted">Covers {covers}</p>
              </div>
              {state === 'Invite' ? <Pill filled>Invite</Pill> : <span className="text-[12px] font-medium text-accent">{state}</span>}
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

/** Set 2: the team's room, live, plus the room list with unread counts. */
function ChatSet() {
  return (
    <>
      <div className="collage__piece flex flex-col" style={pos(4, 6, 58, 86)}>
        <div className="border-b border-line px-4 py-3">
          <p className="text-[14px] font-medium">Sunday Shippers</p>
          <p className="flex items-center gap-3 text-[12px] text-muted">
            <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Alex</span>
            <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Chloé</span>
          </p>
        </div>
        <div className="flex flex-1 flex-col justify-end gap-2 p-4">
          <p className="max-w-[80%] self-start rounded-lg bg-surface px-3 py-2">The scraper works. Pushing the API next.</p>
          <p className="max-w-[80%] self-end rounded-lg bg-ink px-3 py-2 text-bg">Nice. I’ll wire the map view to it.</p>
          <p className="max-w-[80%] self-start rounded-lg bg-surface px-3 py-2">Demo at 10 tomorrow?</p>
          <p className="text-[12px] italic text-muted">Chloé is typing…</p>
        </div>
      </div>
      <div className="collage__piece" style={pos(58, 18, 38)}>
        {[
          ['Sunday Shippers', 'Team chat', '2'],
          ['Amira Khalil · Sunday Shippers', 'Direct', '1'],
        ].map(([title, kind, n]) => (
          <div key={title} className="flex items-center gap-2 border-b border-line px-3 py-2.5 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{title}</p>
              <p className="text-[12px] text-muted">{kind}</p>
            </div>
            <span className="badge">{n}</span>
          </div>
        ))}
      </div>
      <div className="collage__piece p-3" style={pos(56, 64, 40, 32)}>
        <p className="label">Direct · Amira Khalil</p>
        <p className="mt-1">Happy to own the Postgres side. Is the Backend role still open?</p>
      </div>
    </>
  )
}

/** Set 3: a candidate's profile and the owner deciding on their request. */
function RequestSet() {
  return (
    <>
      <div className="collage__piece p-4" style={pos(4, 8, 48)}>
        <p className="text-[16px] font-medium">Amira Khalil</p>
        <p className="text-muted">Computer Science</p>
        <p className="label mt-3">Backend</p>
        <div className="mt-1 flex gap-1.5"><Chip>Node</Chip><Chip>Postgres</Chip></div>
        <p className="label mt-2">DevOps</p>
        <div className="mt-1 flex gap-1.5"><Chip>Docker</Chip></div>
      </div>
      <div className="collage__piece p-3" style={pos(58, 10, 38)}>
        <p className="font-medium">Hack Western</p>
        <p className="text-muted">15 attending · teams up to 4</p>
        <div className="mt-2"><Pill filled>Attending ✓</Pill></div>
      </div>
      <div className="collage__piece p-4" style={pos(30, 52, 66, 44)}>
        <p className="label">Inbox · waiting on you</p>
        <p className="mt-2 text-[14px]">
          <b className="font-medium">Amira Khalil</b> wants to join <b className="font-medium">Sunday Shippers</b> as{' '}
          <b className="font-medium">Backend</b>
        </p>
        <div className="mt-3 flex gap-2"><Pill filled>Accept</Pill><Pill>Decline</Pill><Pill>Message candidate</Pill></div>
      </div>
    </>
  )
}

const SETS = [MatchingSet, ChatSet, RequestSet]
