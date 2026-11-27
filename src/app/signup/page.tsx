import type { Metadata } from 'next'
import { AuthForm } from '@/components/AuthForm'
import { PageHead } from '@/components/PageHead'

export const metadata: Metadata = { title: 'Sign up · Team Finder' }

export default function SignUpPage() {
  return (
    <div className="wrap grid flex-1 gap-10 py-16 max-sm:py-10 lg:grid-cols-12">
      <div className="flex flex-col gap-8 lg:col-span-5">
        <PageHead title="Create your account" lead="Next you’ll add your skills, so teams that need them can find you." />
        <div className="card">
          <AuthForm mode="signup" />
        </div>
      </div>
      <aside className="flex flex-col justify-end lg:col-span-5 lg:col-start-8">
        <ol className="m-0 flex list-none flex-col gap-0 p-0">
          {[
            ['01', 'Profile', 'Your skills, grouped by role, plus GitHub and portfolio links.'],
            ['02', 'Hackathons', 'Mark the ones you’re going to.'],
            ['03', 'Team', 'Request to join for a role, or accept an invite.'],
          ].map(([n, t, d]) => (
            <li key={n} className="flex gap-4 border-t border-line py-4">
              <span className="mono pt-0.5 text-muted">{n}</span>
              <span>
                <span className="font-medium">{t}.</span> {d}
              </span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  )
}
