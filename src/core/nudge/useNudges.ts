import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '../client'
import type { Tables } from '../db/database.types'
import { useHousehold } from '../household/useHousehold'
import { isoDay } from '../lib/day'
import { uuidv7 } from '../lib/uuid'
import { useLiveQuery } from '../sync/useSync'
import type { SignKey } from './signs'

export type Nudge = Tables<'nudge'>

/** Le dernier clin d'œil reçu et pas encore vu, s'il date d'aujourd'hui ; et de quoi en envoyer un. */
export function useNudges() {
  const client = useClient()
  const queryClient = useQueryClient()
  const { household, me, members } = useHousehold()
  const myId = me?.profile.id ?? ''
  const partner = members.find((m) => m.profile.id !== myId)
  const key = ['nudge', household.id, myId] as const

  const query = useLiveQuery({
    tables: ['nudge'],
    queryKey: key,
    enabled: !!myId,
    queryFn: async () => {
      const { data, error } = await client
        .from('nudge')
        .select('*')
        .eq('household_id', household.id)
        .eq('to_user', myId)
        .is('seen_at', null)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
      if (error) throw error
      const latest = data?.[0] ?? null
      // La bulle s'efface à minuit : un signe d'hier ne s'affiche plus.
      return latest && isoDay(new Date(latest.created_at)) === isoDay() ? latest : null
    },
  })

  /** Envoie un signe ; « crossed » : l'autre vous en avait envoyé un dans la minute (la base le dit). */
  const send = async (sign: SignKey, big = false): Promise<'ok' | 'crossed' | 'too-soon' | 'failed'> => {
    if (!partner) return 'failed'
    const { data, error } = await client
      .from('nudge')
      .insert({ id: uuidv7(), household_id: household.id, from_user: myId, to_user: partner.profile.id, sign, big })
      .select('crossed')
    if (!error) {
      const row = (Array.isArray(data) ? data[0] : data) as { crossed?: boolean } | null
      return row?.crossed ? 'crossed' : 'ok'
    }
    return (error as { hint?: string }).hint === 'trop_tot' ? 'too-soon' : 'failed'
  }

  const markSeen = async (nudge: Nudge) => {
    queryClient.setQueryData(key, null)
    await client.from('nudge').update({ seen_at: new Date().toISOString() }).eq('id', nudge.id)
  }

  return { received: query.data ?? null, partner, send, markSeen }
}
