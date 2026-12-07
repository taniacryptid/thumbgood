import * as React from 'react'
import { LoaderCircle } from 'lucide-react'
import {
  AuthError,
  login,
  oauthLogin,
  requestPasswordRecovery,
  signup,
  updateUser,
} from '@netlify/identity'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { OAuthProvider } from '@/lib/account/auth'

type Mode = 'signin' | 'signup' | 'forgot' | 'reset'

const MESSAGES: Record<number, string> = {
  401: 'That email and password don’t match an account.',
  403: 'New accounts aren’t open right now.',
  422: 'Check the email address, and use a password of at least 8 characters.',
  429: 'Too many tries. Check your inbox, or try again in a few minutes.',
}

const messageOf = (err: unknown) =>
  err instanceof AuthError
    ? ((err.status ? MESSAGES[err.status] : undefined) ?? err.message)
    : err instanceof Error
      ? err.message
      : 'Something went wrong. Try again.'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path
        fill="currentColor"
        d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.96S8.78 6.26 12 6.26c1.83 0 3.06.78 3.76 1.45l2.57-2.47C16.68 3.7 14.55 2.75 12 2.75 6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25c5.34 0 8.88-3.75 8.88-9.04 0-.6-.07-1.06-.15-1.51Z"
      />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path
        fill="currentColor"
        d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.8c-2.92.63-3.54-1.4-3.54-1.4-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.08-.64.08-.64 1.05.08 1.6 1.08 1.6 1.08.94 1.6 2.46 1.14 3.06.87.1-.68.37-1.14.66-1.4-2.33-.27-4.78-1.17-4.78-5.18 0-1.15.41-2.08 1.08-2.82-.1-.27-.47-1.34.1-2.79 0 0 .89-.28 2.9 1.08a10 10 0 0 1 5.27 0c2-1.36 2.89-1.08 2.89-1.08.58 1.45.21 2.52.1 2.79.68.74 1.08 1.67 1.08 2.82 0 4.02-2.45 4.9-4.79 5.17.38.33.71.97.71 1.96v2.9c0 .28.19.61.73.5A10.5 10.5 0 0 0 12 1.5Z"
      />
    </svg>
  )
}

/**
 * Sign in or create an account: Google, GitHub, or email and password.
 * Also sets a new password after a reset link (`mode: 'reset'`).
 */
export function AuthDialog({
  open,
  onOpenChange,
  providers,
  reset = false,
  reason,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  providers: Record<OAuthProvider, boolean> | null
  /** After a password reset link: only ask for the new password. */
  reset?: boolean
  /** Why signing in is being asked for, shown under the title. */
  reason?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        {/* Inside the content, so every opening starts from a fresh form. */}
        <AuthForm
          providers={providers}
          reset={reset}
          reason={reason}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}

function AuthForm({
  providers,
  reset,
  reason,
  onDone,
}: {
  providers: Record<OAuthProvider, boolean> | null
  reset: boolean
  reason?: string
  onDone: () => void
}) {
  const [mode, setMode] = React.useState<Mode>(reset ? 'reset' : 'signin')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  // Before the settings load, offer both; once known, only what's turned on.
  const show = (p: OAuthProvider) => providers === null || providers[p]

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'signin') {
        await login(email, password)
        toast.success('Signed in')
        onDone()
      } else if (mode === 'signup') {
        const user = await signup(email, password)
        if (user.confirmedAt) {
          toast.success('Account created. You’re signed in.')
          onDone()
        } else {
          setNotice(
            `We sent a confirmation link to ${email}. Open it to finish signing up.`,
          )
        }
      } else if (mode === 'forgot') {
        await requestPasswordRecovery(email)
        setNotice(
          `If ${email} has an account, a link to choose a new password is on its way.`,
        )
      } else {
        await updateUser({ password })
        toast.success('Password updated. You’re signed in.')
        onDone()
      }
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(false)
    }
  }

  const title = {
    signin: 'Sign in',
    signup: 'Create your account',
    forgot: 'Reset your password',
    reset: 'Choose a new password',
  }[mode]

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {mode === 'reset'
            ? 'Pick a password of at least 8 characters.'
            : (reason ??
              'Save your brand kits and templates, and pick them up on any device. Free.')}
        </DialogDescription>
      </DialogHeader>

      {mode === 'signin' || mode === 'signup' ? (
        <div className="grid gap-2">
          {show('google') ? (
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => oauthLogin('google')}
            >
              <GoogleIcon />
              Continue with Google
            </Button>
          ) : null}
          {show('github') ? (
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => oauthLogin('github')}
            >
              <GitHubIcon />
              Continue with GitHub
            </Button>
          ) : null}
          {show('google') || show('github') ? (
            <div className="my-1 flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or with email
              <span className="h-px flex-1 bg-border" />
            </div>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={submit} className="grid gap-3">
        {mode !== 'reset' ? (
          <div className="grid gap-1.5">
            <Label htmlFor="auth-email" className="text-xs">
              Email
            </Label>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        ) : null}
        {mode !== 'forgot' ? (
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="auth-password" className="text-xs">
                {mode === 'reset' ? 'New password' : 'Password'}
              </Label>
              {mode === 'signin' ? (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  onClick={() => setMode('forgot')}
                >
                  Forgot it?
                </button>
              ) : null}
            </div>
            <Input
              id="auth-password"
              type="password"
              autoComplete={
                mode === 'signin' ? 'current-password' : 'new-password'
              }
              minLength={mode === 'signin' ? undefined : 8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs leading-snug text-destructive">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-xs leading-snug text-primary">
            {notice}
          </p>
        ) : null}
        <Button type="submit" className="rounded-full" disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" /> : null}
          {
            {
              signin: 'Sign in',
              signup: 'Create account',
              forgot: 'Send reset link',
              reset: 'Save password',
            }[mode]
          }
        </Button>
      </form>

      {mode !== 'reset' ? (
        <p className="text-center text-xs text-muted-foreground">
          {mode === 'signin' ? (
            <>
              New here?{' '}
              <button
                type="button"
                className="text-foreground underline-offset-2 hover:underline"
                onClick={() => setMode('signup')}
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Have an account?{' '}
              <button
                type="button"
                className="text-foreground underline-offset-2 hover:underline"
                onClick={() => setMode('signin')}
              >
                Sign in
              </button>
            </>
          )}
        </p>
      ) : null}
    </>
  )
}
