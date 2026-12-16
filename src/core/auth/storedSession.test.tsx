import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientProvider } from '../ClientProvider'
import type { OhoClient } from '../client'
import { AuthProvider } from './AuthProvider'
import { readStoredSession } from './storedSession'
import { useAuth } from './useAuth'

const KEY = 'sb-test-auth-token'
const stored = { access_token: 'ancien', refresh_token: 'r', expires_at: 1, user: { id: 'user-a' } }

/** Un client dont le jeton expiré ne peut pas être renouvelé : le réseau ne répond pas. */
function offlineClient() {
  return {
    auth: {
      storageKey: KEY,
      getSession: vi.fn(async () => ({ data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: vi.fn(async () => ({ error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } })),
    },
  } as unknown as OhoClient
}

function Probe() {
  const { status, userId, signOut } = useAuth()
  return (
    <>
      <p>{`${status} ${userId ?? '-'}`}</p>
      <button type="button" onClick={() => void signOut()}>
        Se déconnecter
      </button>
    </>
  )
}

function renderAuth(client: OhoClient) {
  return render(
    <ClientProvider client={client}>
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </QueryClientProvider>
    </ClientProvider>,
  )
}

afterEach(() => localStorage.clear())

describe('session gardée sur l’appareil', () => {
  it('se lit sans réseau, et pas sur un faux client sans clé', () => {
    localStorage.setItem(KEY, JSON.stringify(stored))
    expect(readStoredSession(offlineClient())?.user.id).toBe('user-a')
    expect(readStoredSession({ auth: {} } as unknown as OhoClient)).toBeNull()
    localStorage.setItem(KEY, '{"access_token":"x"}')
    expect(readStoredSession(offlineClient())).toBeNull()
  })

  it('ouvre l’app tout de suite, et la garde ouverte hors ligne avec un jeton expiré', async () => {
    localStorage.setItem(KEY, JSON.stringify(stored))
    const client = offlineClient()
    renderAuth(client)
    // Connecté dès le premier rendu, sans attendre le serveur.
    expect(screen.getByText('signedIn user-a')).toBeInTheDocument()
    await waitFor(() => expect(client.auth.getSession).toHaveBeenCalled())
    // Le renouvellement a échoué faute de réseau : pas de renvoi vers l'écran de connexion.
    expect(screen.getByText('signedIn user-a')).toBeInTheDocument()
  })

  it('sans session sur l’appareil, attend le serveur puis mène à la connexion', async () => {
    renderAuth(offlineClient())
    expect(screen.getByText('loading -')).toBeInTheDocument()
    expect(await screen.findByText('signedOut -')).toBeInTheDocument()
  })

  it('se déconnecter hors ligne efface quand même la session de l’appareil', async () => {
    localStorage.setItem(KEY, JSON.stringify(stored))
    renderAuth(offlineClient())
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }))
    expect(await screen.findByText('signedOut -')).toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBeNull()
  })
})
