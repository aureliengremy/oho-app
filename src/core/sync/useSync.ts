import { createContext, useContext } from 'react'
import { useQuery, type Query, type QueryKey, type UseQueryOptions } from '@tanstack/react-query'
import type { OutboxOp } from './outbox'

/** État du canal temps réel : abonné, en cours de (re)connexion, ou tombé (repli en polling). */
export type RealtimeState = 'connecting' | 'live' | 'down'

/** Tables du socle suivies en temps réel ; chaque outil ajoute les siennes dans le registre. */
export const CORE_TABLES = ['household', 'membership', 'tool_activation', 'activity_log'] as const

/** Intervalle du repli en polling quand le temps réel ne répond pas (décision T9). */
export const POLL_INTERVAL = 30_000

/** Pas de polling quand le temps réel tient, ni hors ligne (rien ne passerait). */
export function pollInterval(realtime: RealtimeState, online: boolean): number | false {
  return realtime !== 'live' && online ? POLL_INTERVAL : false
}

export interface SyncValue {
  online: boolean
  realtime: RealtimeState
  outbox: readonly OutboxOp[]
  /** Met une écriture en file d'attente ; elle partira au retour du réseau. */
  queue: (op: OutboxOp) => void
  /** Écritures refusées par le serveur au rejeu, à montrer une fois. */
  rejected: readonly OutboxOp[]
  dismissRejected: () => void
}

export const SyncContext = createContext<SyncValue | null>(null)

const offlineDefault: SyncValue = {
  online: true,
  realtime: 'down',
  outbox: [],
  queue: () => {
    throw new Error('queue appelée hors de <SyncProvider>')
  },
  rejected: [],
  dismissRejected: () => {},
}

/** État de la synchronisation. Hors de <SyncProvider> : en ligne, sans temps réel, sans file. */
export function useSync(): SyncValue {
  return useContext(SyncContext) ?? offlineDefault
}

/**
 * useQuery qui reste à jour tout seul : rechargé quand une des `tables` change (Realtime), au retour
 * au premier plan et au retour du réseau, et toutes les 30 s quand le temps réel ne répond pas.
 * Relue à l'ouverture d'un écran si elle vient du cache de l'appareil ou date de plus de 30 s.
 * C'est le hook que chaque outil utilise pour ses lectures.
 */
export function useLiveQuery<TData, TKey extends QueryKey>(
  options: UseQueryOptions<TData, Error, TData, TKey> & { tables: readonly string[] },
) {
  const { realtime, online } = useSync()
  const { tables, ...query } = options
  return useQuery({
    ...query,
    meta: { ...query.meta, tables },
    refetchInterval: pollInterval(realtime, online),
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchOnMount: refetchOnOpen,
  })
}

/** Moment où l'app a été ouverte : ce qui a été lu avant vient du cache gardé sur l'appareil. */
const OPENED_AT = Date.now()

/**
 * Relecture à l'ouverture d'un écran. Le cache de l'appareil peut dater d'avant une écriture (voir
 * `isSettled`) : il est toujours relu, et affiché pendant ce temps. Ce qui a déjà été lu depuis
 * l'ouverture de l'app est tenu à jour par le temps réel : relu seulement s'il date de plus de 30 s
 * (`staleTime`), au lieu de repartir au serveur à chaque passage d'un onglet à l'autre.
 */
export function refetchOnOpen(query: Pick<Query, 'state'>): boolean | 'always' {
  return query.state.dataUpdatedAt < OPENED_AT ? 'always' : true
}

/**
 * Vrai quand la requête a été relue depuis l'ouverture de l'écran, ou ne peut pas l'être (hors
 * ligne, erreur), ou a été lue depuis l'ouverture de l'app et n'a pas changé depuis. Avant cela, les données viennent peut-être du cache de l'appareil : un voyage
 * créé depuis, ou ouvert par un lien, y manque encore. Un écran ne conclut « introuvable » qu'après.
 */
export function isSettled(query: {
  isFetchedAfterMount: boolean
  fetchStatus: string
  isError: boolean
  isStale: boolean
  dataUpdatedAt: number
}) {
  // Lue depuis l'ouverture de l'app et toujours fraîche : pas relue en entrant sur l'écran, et sûre.
  const freshThisSession = query.dataUpdatedAt >= OPENED_AT && !query.isStale && query.fetchStatus === 'idle'
  return query.isFetchedAfterMount || freshThisSession || query.fetchStatus === 'paused' || query.isError
}
