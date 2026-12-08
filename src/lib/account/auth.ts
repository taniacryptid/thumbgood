/**
 * Sign-in state from Netlify Identity (email and password, Google, GitHub).
 * Signing in is optional: everything works signed out, and an account adds
 * saved brand kits and templates.
 */

import * as React from 'react'
import {
  AuthError,
  getSettings,
  getUser,
  handleAuthCallback,
  onAuthChange,
  type User,
} from '@netlify/identity'
import { toast } from 'sonner'

/**
 * Admins (the `admin` Identity role, set in the Netlify dashboard) can edit
 * the example kits for everyone. The server checks it again on every save.
 */
export const isAdmin = (user: User | null) => !!user?.roles?.includes('admin')

export type OAuthProvider = 'google' | 'github'

export interface AuthState {
  user: User | null
  /** False until the session has been checked, so the UI doesn't flicker. */
  ready: boolean
  /** True after a password reset link: the user has to choose a password. */
  recovering: boolean
  doneRecovering: () => void
  /** Sign-in providers turned on for the site (null until known). */
  providers: Record<OAuthProvider, boolean> | null
}

export function useAuth(): AuthState {
  const [user, setUser] = React.useState<User | null>(null)
  const [ready, setReady] = React.useState(false)
  const [recovering, setRecovering] = React.useState(false)
  const [providers, setProviders] = React.useState<Record<
    OAuthProvider,
    boolean
  > | null>(null)

  React.useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        // Links back from Google, GitHub and emails land with a hash.
        const result = await handleAuthCallback()
        if (result?.type === 'recovery') setRecovering(true)
        if (result?.type === 'confirmation')
          toast.success('Email confirmed. You’re signed in.')
      } catch (err) {
        if (err instanceof AuthError) toast.error(err.message)
      }
      const u = await getUser()
      if (!cancelled) {
        setUser(u)
        setReady(true)
      }
    })()
    getSettings()
      .then((s) => {
        if (!cancelled)
          setProviders({
            google: !!s.providers.google,
            github: !!s.providers.github,
          })
      })
      .catch(() => undefined)
    const off = onAuthChange((_event, u) => setUser(u))
    return () => {
      cancelled = true
      off()
    }
  }, [])

  return {
    user,
    ready,
    recovering,
    doneRecovering: () => setRecovering(false),
    providers,
  }
}
