import type { OhoClient } from '../client'
import { isoDay } from '../lib/day'
import { tripDay, tripOn, watchedOn, yearAgo, type Memory, type MemoryTrip, type MemoryWatch } from './memory'

async function rows<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data ?? []
}

/**
 * Le souvenir du jour, un an plus tôt : un voyage en premier, sinon un titre vu ce jour-là.
 * Seule lecture qui croise deux outils, d'où sa place dans le socle.
 */
export async function fetchMemory(
  client: OhoClient,
  householdId: string,
  sources: { trips: boolean; watchlist: boolean },
  today: string = isoDay(),
): Promise<Memory | null> {
  const day = yearAgo(today)
  if (sources.trips) {
    // Les voyages archivés comptent : un souvenir l'est souvent.
    const trips = await rows<MemoryTrip>(
      client.from('trip').select('id, title, destination, cover_emoji, start_date, end_date, status').eq('household_id', householdId).is('deleted_at', null),
    )
    const trip = tripOn(trips, day)
    if (trip) {
      const done = await rows<{ title: string; sort_order: number }>(
        client.from('trip_activity').select('title, sort_order').eq('trip_id', trip.id).eq('done', true).is('deleted_at', null).order('sort_order', { ascending: true }),
      )
      return { kind: 'trip', day, trip, ...tripDay(trip, day), done: done.map((d) => d.title) }
    }
  }
  if (sources.watchlist) {
    const items = await rows<MemoryWatch>(
      client.from('watch_item').select('id, title, kind, status, watched_at').eq('household_id', householdId).is('deleted_at', null).in('status', ['watched', 'watching']),
    )
    const item = watchedOn(items, day)
    if (item) {
      const ratings = await rows<{ user_id: string; rating: number }>(
        client.from('watch_rating').select('user_id, rating').eq('watch_item_id', item.id).is('deleted_at', null),
      )
      return { kind: 'watch', day, item, ratings }
    }
  }
  return null
}
