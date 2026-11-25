import Link from 'next/link'
import { DemoSignInButton } from '@/components/DemoSignInButton'

// The landing page is fully static (no session read), so it prerenders and loads instantly.
export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 py-16">
      <section className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">Find your hackathon team.</h1>
        <p className="max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
          Build a profile with your skills, mark the hackathons you’re going to, and get matched with teams that need
          exactly what you do. Then chat with them in real time.
        </p>
        <div className="flex flex-wrap items-start gap-3">
          <Link href="/signup" className="btn-primary">
            Create your profile
          </Link>
          <DemoSignInButton />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ['Profiles', 'Pick your skills from a shared list, grouped by role, plus GitHub and portfolio links.'],
          ['Teams', 'Post a team with the roles you still need. Request to join, or invite people directly.'],
          ['Matching', 'Owners see attendees ranked by how many of their open roles each person covers.'],
        ].map(([title, text]) => (
          <div key={title} className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{text}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
