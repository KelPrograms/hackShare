import Link from 'next/link'
import { DemoSignInButton } from '@/components/DemoSignInButton'
import { ChatFrame, MatchingFrame } from '@/components/landing/AppFrames'
import { HeroCollage } from '@/components/landing/HeroCollage'
import { RiseText } from '@/components/landing/RiseText'

// The landing page is fully static (no session read), so it prerenders and loads instantly.
// Layout after the design system: one section per screen, the triptych hero, the app's own UI in app frames.
export default function Home() {
  return (
    <>
      <Hero />
      <Matching />
      <Chat />
      <Steps />
      <Closing />
    </>
  )
}

/** One screen: the h1 and lead on the left, the app's screens in the middle, the main action on the right. */
function Hero() {
  return (
    <section
      aria-labelledby="hero-h"
      className="flex min-h-[calc(100svh-var(--nav))] flex-col pt-12 pb-16 max-sm:pt-8 max-sm:pb-6"
    >
      <div className="wrap flex flex-1 flex-col gap-8 lg:grid lg:grid-cols-12 lg:gap-6">
        <div className="flex flex-col justify-center lg:col-span-4 xl:col-span-3">
          <h1
            id="hero-h"
            className="m-0 text-[clamp(40px,1.143vw+35.54px,52px)] leading-[1.04] tracking-[var(--display-tracking-xl)]"
          >
            <RiseText text="Teammate finder for student hackathons" />
          </h1>
          <p className="enter-up mt-4 mb-0 max-w-[34ch] text-[16px]" style={{ ['--d' as string]: '420ms' }}>
            List your skills and the hackathons you’re going to. Team owners see you ranked by the open roles you
            cover, then chat with you live.{' '}
            <span className="muted">Teams of 2 to 8, one team per person per hackathon.</span>
          </p>
        </div>
        <div className="min-h-[420px] lg:col-span-8 lg:min-h-0 xl:col-span-6">
          <HeroCollage />
        </div>
        <div
          className="enter-up flex flex-col items-stretch justify-end gap-3 lg:col-span-4 lg:col-start-1 xl:col-span-3 xl:col-start-10 xl:items-end"
          style={{ ['--d' as string]: '500ms' }}
        >
          <Link href="/signup" className="btn-primary !min-h-16 !px-6 !text-[20px] max-lg:!min-h-14 max-lg:!text-[16px]">
            Create your profile
          </Link>
          <DemoSignInButton />
        </div>
      </div>
    </section>
  )
}

function SectionHead({ id, title, more }: { id: string; title: string; more: string }) {
  return (
    <h2 id={id} className="m-0 max-w-[24ch] text-[clamp(30px,1.6vw+22px,48px)]">
      {title} <span className="muted">{more}</span>
    </h2>
  )
}

/** One screen: how matching ranks people, shown on a real team page. */
function Matching() {
  return (
    <section aria-labelledby="matching-h" className="flex min-h-[100svh] flex-col pt-[120px] pb-[72px] max-sm:pt-24 max-sm:pb-12">
      <div className="wrap flex flex-col gap-12 max-sm:gap-8">
        <SectionHead
          id="matching-h"
          title="Suggested teammates for every open role."
          more="Ranked by roles covered, then matching skills, then total skills."
        />
        <div className="grid gap-6 lg:grid-cols-12">
          <ul className="m-0 flex list-none flex-col gap-6 p-0 lg:col-span-4">
            {[
              ['Only people who can join', 'Attending the same hackathon, on no team there yet, and covering at least one role you still need.'],
              ['Each suggestion explains itself', 'You see which of your open roles a person covers and the skills that put them there.'],
              ['Invite in one click', 'An invite is for one role. Someone who already asked to join shows “Requested” instead.'],
            ].map(([t, d]) => (
              <li key={t} className="border-t border-line pt-4">
                <h3 className="m-0 text-[20px] tracking-[-0.02em]">{t}</h3>
                <p className="mt-2 mb-0">{d}</p>
              </li>
            ))}
          </ul>
          <div className="lg:col-span-8">
            <MatchingFrame />
          </div>
        </div>
      </div>
    </section>
  )
}

/** One screen on the contrasting ground: the chat. */
function Chat() {
  return (
    <section aria-labelledby="chat-h" className="flex min-h-[100svh] flex-col bg-surface pt-[120px] pb-[72px] max-sm:pt-24 max-sm:pb-12">
      <div className="wrap flex flex-col gap-12 max-sm:gap-8">
        <SectionHead
          id="chat-h"
          title="Real-time chat for teams and candidates."
          more="See who’s online and who’s typing; messages sent while you were offline appear when you reconnect."
        />
        <ChatFrame />
      </div>
    </section>
  )
}

/** One screen: the three steps from profile to team, as cards. */
function Steps() {
  const steps = [
    {
      n: '01',
      t: 'Profile',
      d: 'Pick skills from one shared list, grouped by role, and add your GitHub and portfolio.',
      ui: (
        <div className="flex flex-wrap gap-2">
          <span className="chip chip-selected">Node</span>
          <span className="chip chip-selected">Postgres</span>
          <span className="chip">+ React</span>
          <span className="chip">+ Figma</span>
        </div>
      ),
    },
    {
      n: '02',
      t: 'Hackathons',
      d: 'Mark the events you’re going to. Teams there can only find people who attend.',
      ui: (
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-line bg-bg px-4 py-3 text-[14px]">
          <span>
            <span className="font-medium">Hack Western</span> <span className="muted">· 15 attending</span>
          </span>
          <span className="inline-flex h-8 items-center rounded-[8px] bg-accent px-3 text-[13px] font-medium text-accent-ink">
            Attending ✓
          </span>
        </div>
      ),
    },
    {
      n: '03',
      t: 'Requests and invites',
      d: 'Ask to join for a role or get invited. Accepting one cancels your other requests at that hackathon.',
      ui: (
        <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-line bg-bg px-4 py-3 text-[14px]">
          <span className="min-w-0 flex-1">Amira wants to join as Backend</span>
          <span className="inline-flex h-8 items-center rounded-[8px] bg-accent px-3 text-[13px] font-medium text-accent-ink">Accept</span>
          <span className="inline-flex h-8 items-center rounded-[8px] border border-line px-3 text-[13px] font-medium">Decline</span>
        </div>
      ),
    },
  ]
  return (
    <section aria-labelledby="steps-h" className="flex min-h-[100svh] flex-col pt-[120px] pb-[72px] max-sm:pt-24 max-sm:pb-12">
      <div className="wrap flex flex-col gap-12 max-sm:gap-8">
        <SectionHead id="steps-h" title="From profile to team in three steps." more="Every rule is checked on the server." />
        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((s) => (
            <article key={s.n} className="card flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <span className="mono text-muted">{s.n}</span>
                <h3 className="m-0 text-[20px] tracking-[-0.02em]">{s.t}</h3>
                <p className="m-0">{s.d}</p>
              </div>
              <div className="mt-auto" aria-hidden>
                {s.ui}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/** The close and the footer, one screen on the dark ground. */
function Closing() {
  return (
    <footer aria-labelledby="close-h" className="flex min-h-[100svh] flex-col bg-ink pt-[120px] pb-[72px] text-bg max-sm:pt-24 max-sm:pb-12">
      <div className="wrap flex flex-1 flex-col justify-between gap-16">
        <div className="flex flex-col items-start gap-8">
          <h2 id="close-h" className="m-0 max-w-[16ch] text-[clamp(40px,3vw+20px,80px)] tracking-[var(--display-tracking-xl)]">
            Find a team for your next hackathon
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="btn-primary !min-h-14 !px-8 !text-[18px]">
              Create your profile
            </Link>
            {/* A link, not a second demo button: the page keeps exactly one data-testid="demo-signin". */}
            <Link href="/signin" className="btn-secondary !min-h-14 !border-[rgb(247_247_245/0.4)] !px-8 !text-[18px] !text-bg">
              Sign in to your team
            </Link>
          </div>
        </div>
        <div className="flex flex-col gap-4 border-t border-[rgb(247_247_245/0.16)] pt-6 text-[14px] text-[rgb(247_247_245/0.7)] sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[16px] font-medium text-bg">Team Finder</span>
          <nav aria-label="Footer" className="flex gap-6">
            <Link href="/hackathons" className="nav-link !text-[rgb(247_247_245/0.8)]">Hackathons</Link>
            <Link href="/signin" className="nav-link !text-[rgb(247_247_245/0.8)]">Sign in</Link>
          </nav>
          <span>Built with Next.js, Supabase and Postgres</span>
        </div>
      </div>
    </footer>
  )
}
