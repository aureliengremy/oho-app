import type { Session } from '@supabase/supabase-js'
import type { OhoClient } from '../client'

/**
 * La session gardée sur l'appareil par supabase-js, lue tout de suite et sans réseau.
 *
 * `getSession()` attend le serveur quand le jeton d'accès a expiré (au-delà d'une heure sans ouvrir
 * l'app) : l'écran restait sur « Chargement » le temps de le renouveler, et sur l'écran de connexion
 * s'il n'y avait pas de réseau. Avec cette lecture, l'app s'ouvre sur le cache pendant que le jeton
 * se renouvelle ; les requêtes, elles, attendent toujours le nouveau jeton.
 */
export function readStoredSession(client: OhoClient): Session | null {
  try {
    // Clé interne de supabase-js (« sb-<projet>-auth-token ») ; absente d'un faux client de test.
    const key = (client.auth as unknown as { storageKey?: unknown }).storageKey
    if (typeof key !== 'string') return null
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const session = JSON.parse(raw) as Partial<Session> | null
    // Sans jeton de renouvellement ni compte, rien ne pourra être rouvert.
    if (!session?.refresh_token || !session.access_token || !session.user?.id) return null
    return session as Session
  } catch {
    return null
  }
}

/**
 * Efface la session de l'appareil. Sert quand `signOut()` n'a pas pu le faire : hors ligne avec un
 * jeton expiré, supabase-js renonce sans rien effacer, et le compte resterait ouvert.
 */
export function forgetStoredSession(client: OhoClient) {
  try {
    const key = (client.auth as unknown as { storageKey?: unknown }).storageKey
    if (typeof key === 'string') window.localStorage.removeItem(key)
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}
