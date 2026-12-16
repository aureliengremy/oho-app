import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '../client'
import { clearLocalData } from '../sync/localData'
import { forgetStoredSession, readStoredSession } from './storedSession'
import { AuthContext, authErrorMessage, passwordErrorMessage, passwordPath, type AuthStatus, type AuthValue } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useClient()
  const queryClient = useQueryClient()
  // La session de l'appareil, si elle existe, ouvre l'app tout de suite (voir readStoredSession).
  const [session, setSession] = useState<Session | null>(() => readStoredSession(client))
  const [status, setStatus] = useState<AuthStatus>(() => (readStoredSession(client) ? 'signedIn' : 'loading'))
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    let active = true
    // La session persistée (localStorage) est relue au démarrage : pas de reconnexion à la réouverture.
    // Pas de session alors que l'appareil en garde une : le jeton n'a pas pu être renouvelé faute de
    // réseau. supabase-js efface la session (et prévient par SIGNED_OUT) quand le serveur la refuse
    // vraiment ; d'ici là, on reste connecté sur le cache, et le renouvellement reprendra tout seul.
    const apply = (next: Session | null) => {
      if (!active) return
      if (!next && readStoredSession(client)) return
      setSession(next)
      setStatus(next ? 'signedIn' : 'signedOut')
    }
    client.auth
      .getSession()
      .then(({ data }) => apply(data.session))
      .catch(() => apply(null))
    const { data } = client.auth.onAuthStateChange((event, next) => {
      // Ouverture du lien « nouveau mot de passe » : vrai même si Supabase a redirigé vers l'accueil.
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') {
        setRecovering(false)
        setSession(null)
        setStatus('signedOut')
        return
      }
      apply(next)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [client])

  const value = useMemo<AuthValue>(
    () => ({
      status,
      session,
      userId: session?.user.id ?? null,
      async signInWithPassword(email, password) {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
        return { error: error ? authErrorMessage(error.message) : null }
      },
      async sendMagicLink(email) {
        const { error } = await client.auth.signInWithOtp({
          email: email.trim(),
          // Inscription fermée (décision S13) : le lien ne part que pour un compte existant.
          options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
        })
        return { error: error ? authErrorMessage(error.message) : null }
      },
      recovering,
      async sendPasswordLink() {
        const email = session?.user.email
        if (!email) return { error: 'Aucun courriel n’est associé à ce compte.' }
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}${passwordPath}`,
        })
        return { error: error ? passwordErrorMessage(error.message) : null }
      },
      async updatePassword(password) {
        const { error } = await client.auth.updateUser({ password })
        if (error) return { error: passwordErrorMessage(error.message) }
        setRecovering(false)
        return { error: null }
      },
      async signOut() {
        const { error } = await client.auth.signOut().catch((e: unknown) => ({ error: e }))
        if (error && readStoredSession(client)) {
          forgetStoredSession(client)
          setRecovering(false)
          setSession(null)
          setStatus('signedOut')
        }
        // Rien du compte ne reste sur l'appareil : cache des lectures et écritures en attente.
        queryClient.clear()
        clearLocalData()
      },
    }),
    [client, queryClient, recovering, session, status],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
