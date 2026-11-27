// Team Finder's own screens as live HTML at true size (the landing page shows the product, not a picture of it).
// They are pictures of the app, so each frame is role="img" with a label, and nothing inside is clickable.

function FrameBar({ path }: { path: string }) {
  return (
    <div className="app-frame__bar">
      <span className="flex gap-1.5" aria-hidden>
        <i className="h-2.5 w-2.5 rounded-full bg-surface" />
        <i className="h-2.5 w-2.5 rounded-full bg-surface" />
        <i className="h-2.5 w-2.5 rounded-full bg-surface" />
      </span>
      <span>teamfinder / {path}</span>
    </div>
  )
}

function Chip({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <span className={`chip !text-[13px] ${dark ? 'chip-selected' : ''}`}>{children}</span>
}

const SUGGESTIONS = [
  { name: 'Jamal', roles: 'Backend', skills: 'GraphQL, Node, Postgres', state: 'invite' },
  { name: 'Emma', roles: 'Design', skills: 'Figma, Prototyping, UX Research', state: 'requested' },
  { name: 'Isla', roles: 'Design', skills: 'Figma, Illustration', state: 'invite' },
  { name: 'Amira Khalil', roles: 'Backend', skills: 'Node, Postgres', state: 'invited' },
  { name: 'Ben Okafor', roles: 'Backend', skills: 'Python', state: 'invite' },
] as const

/** The owner's view of a team: who's in, what's open, and suggested teammates in ranked order. */
export function MatchingFrame() {
  return (
    <div
      className="app-frame"
      role="img"
      aria-label="A team page in Team Finder: Sunday Shippers needs Backend and Design; five suggested teammates, ranked, each with the roles and skills they cover and an Invite button"
    >
      <FrameBar path="teams / sunday-shippers" />
      <div className="grid gap-0 text-[14px] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col gap-4 border-b border-line p-6 md:border-r md:border-b-0">
          <div>
            <p className="label">Hack Western</p>
            <p className="mt-1 text-[22px] font-medium tracking-[-0.02em]">Sunday Shippers</p>
            <p className="text-muted">2 of 4 members · a campus events map</p>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between rounded-[10px] border border-line px-3 py-2">
              <span>Alex Rivera · owner</span>
              <Chip>Frontend</Chip>
            </div>
            <div className="flex items-center justify-between rounded-[10px] border border-line px-3 py-2">
              <span>Chloé</span>
              <Chip>Data/ML</Chip>
            </div>
          </div>
          <div>
            <p className="label">Still needed</p>
            <div className="mt-2 flex gap-2">
              <Chip dark>Backend</Chip>
              <Chip dark>Design</Chip>
            </div>
          </div>
        </div>
        <div className="p-6">
          <p className="font-medium">Suggested teammates</p>
          <p className="text-[13px] text-muted">Ranked by open roles covered, then matching skills, then total skills</p>
          <ol className="mt-3 flex flex-col divide-y divide-line">
            {SUGGESTIONS.map((s) => (
              <li key={s.name} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="font-medium">{s.name}</span>
                  </p>
                  <p className="truncate text-muted">
                    Covers {s.roles} · {s.skills}
                  </p>
                </div>
                {s.state === 'invite' ? (
                  <span className="inline-flex h-8 items-center rounded-[8px] bg-accent px-3 text-[13px] font-medium text-accent-ink">
                    Invite
                  </span>
                ) : (
                  <span className="text-[13px] font-medium text-accent">{s.state === 'invited' ? 'Invited' : 'Requested'}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}

const MESSAGES = [
  { who: 'Chloé', mine: false, time: 'Sat 10:02', body: 'The scraper for the campus events feed works.' },
  { who: 'You', mine: true, time: 'Sat 10:05', body: 'Nice. I’ll put them on the map view this morning.' },
  { who: 'Chloé', mine: false, time: 'Sat 10:06', body: 'We still need someone for the API. Amira asked about the Backend role.' },
  { who: 'You', mine: true, time: 'Sat 10:09', body: 'Saw it, accepting her now. She’ll get this room’s full history.' },
] as const

/** A team room: the room list with unread counts on the left, the open room on the right. */
export function ChatFrame() {
  return (
    <div
      className="app-frame"
      role="img"
      aria-label="Team Finder chat: a room list with unread counts, and the Sunday Shippers team room with messages, who is online and a typing line"
    >
      <FrameBar path="chat / sunday-shippers" />
      <div className="grid text-[14px] md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <ul className="hidden border-r border-line md:block">
          {[
            { t: 'Sunday Shippers', k: 'Team chat', n: 0, on: true },
            { t: 'Amira Khalil · Sunday Shippers', k: 'Direct', n: 1, on: false },
            { t: 'Jamal · Sunday Shippers', k: 'Direct', n: 2, on: false },
            { t: 'Emma · Sunday Shippers', k: 'Direct · read-only', n: 0, on: false },
          ].map((r) => (
            <li key={r.t} className={`flex items-center gap-2 border-b border-line px-5 py-3.5 ${r.on ? 'bg-bg' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.t}</p>
                <p className="text-[13px] text-muted">{r.k}</p>
              </div>
              {r.n > 0 && <span className="badge">{r.n}</span>}
            </li>
          ))}
        </ul>
        <div className="flex min-h-[400px] flex-col">
          <div className="border-b border-line px-5 py-3">
            <p className="font-medium">Sunday Shippers</p>
            <p className="flex gap-3 text-[13px] text-muted">
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" />Alex Rivera (you)</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" />Chloé</span>
            </p>
          </div>
          <div className="flex flex-1 flex-col justify-end gap-3 p-5">
            {MESSAGES.map((m) => (
              <div key={m.time} className={`flex max-w-[78%] flex-col gap-0.5 ${m.mine ? 'items-end self-end' : 'self-start'}`}>
                <span className="mono text-muted">
                  {m.who} · {m.time}
                </span>
                <p className={`rounded-[12px] px-3.5 py-2 ${m.mine ? 'bg-ink text-bg' : 'bg-surface'}`}>{m.body}</p>
              </div>
            ))}
            <p className="text-[13px] italic text-muted">Chloé is typing…</p>
          </div>
          <div className="flex gap-2 border-t border-line p-3">
            <span className="flex h-11 flex-1 items-center rounded-[8px] border border-line px-3 text-muted">Write a message…</span>
            <span className="inline-flex h-11 items-center rounded-[8px] bg-accent px-5 font-medium text-accent-ink">Send</span>
          </div>
        </div>
      </div>
    </div>
  )
}
