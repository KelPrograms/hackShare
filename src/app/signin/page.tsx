import type { Metadata } from 'next'
import { AuthForm } from '@/components/AuthForm'
import { DemoSignInButton } from '@/components/DemoSignInButton'

export const metadata: Metadata = { title: 'Sign in · Team Finder' }

export default function SignInPage() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-12">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <AuthForm mode="signin" />
      <div className="flex flex-col gap-2 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Just looking around?</p>
        <DemoSignInButton />
      </div>
    </div>
  )
}
