import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '../client'
import type { Tables } from '../db/database.types'
import { uuidv7 } from '../lib/uuid'
import { useLiveQuery } from '../sync/useSync'
import { useHousehold } from './useHousehold'

export type Reaction = Tables<'activity_reaction'>

/** Les mercis vivants sur des lignes du journal ; dire merci et le retirer, tout de suite à l'écran. */
export function useThanks(activityIds: readonly string[]) {
  const client = useClient()
  const queryClient = useQueryClient()
  const { household, me } = useHousehold()
  const myId = me?.profile.id ?? ''
  const key = ['activity-reaction', household.id, activityIds.join(',')] as const

  const query = useLiveQuery({
    tables: ['activity_reaction'],
    queryKey: key,
    enabled: activityIds.length > 0,
    queryFn: async () => {
      const { data, error } = await client
        .from('activity_reaction')
        .select('*')
        .eq('household_id', household.id)
        .in('activity_id', [...activityIds])
        .is('deleted_at', null)
      if (error) throw error
      return data ?? []
    },
  })
  const reactions = query.data ?? []
  const set = (next: (rows: Reaction[]) => Reaction[]) => queryClient.setQueryData<Reaction[]>(key, (rows) => next(rows ?? []))
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['activity-reaction', household.id] })

  const thank = async (activityId: string): Promise<boolean> => {
    const now = new Date().toISOString()
    const row: Reaction = { id: uuidv7(), household_id: household.id, activity_id: activityId, user_id: myId, kind: 'thanks', created_at: now, updated_at: now, deleted_at: null }
    set((rows) => [...rows, row])
    const { error } = await client.from('activity_reaction').insert({ id: row.id, household_id: row.household_id, activity_id: activityId, user_id: myId })
    if (error) await refresh()
    return !error
  }

  const unthank = async (activityId: string) => {
    set((rows) => rows.filter((r) => !(r.activity_id === activityId && r.user_id === myId)))
    const { error } = await client
      .from('activity_reaction')
      .update({ deleted_at: new Date().toISOString() })
      .eq('activity_id', activityId)
      .eq('user_id', myId)
      .is('deleted_at', null)
    if (error) await refresh()
  }

  return {
    mine: (activityId: string) => reactions.some((r) => r.activity_id === activityId && r.user_id === myId),
    received: (activityId: string) => reactions.filter((r) => r.activity_id === activityId && r.user_id !== myId),
    thank,
    unthank,
  }
}
