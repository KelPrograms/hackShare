import type { Metadata } from 'next'
import { AuthForm } from '@/components/AuthForm'
import { DemoSignInButton } from '@/components/DemoSignInButton'
import { PageHead } from '@/components/PageHead'

export const metadata: Metadata = { title: 'Sign in · Team Finder' }

export default function SignInPage() {
  return (
    <div className="wrap grid flex-1 gap-10 py-16 max-sm:py-10 lg:grid-cols-12">
      <div className="flex flex-col gap-8 lg:col-span-5">
        <PageHead title="Sign in" lead="Pick up where your team left off: requests, invites and chat." />
        <div className="card">
          <AuthForm mode="signin" />
        </div>
      </div>
      <aside className="flex flex-col justify-end gap-4 lg:col-span-5 lg:col-start-8">
        <div className="card flex flex-col gap-4 bg-surface">
          <h2 className="section-title">Just looking around?</h2>
          <p className="m-0">
            The demo student owns a team at Hack Western, has requests waiting and a chat history, so every screen has
            something in it.
          </p>
          <DemoSignInButton />
        </div>
      </aside>
    </div>
  )
}
