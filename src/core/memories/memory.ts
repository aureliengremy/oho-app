import { daysBetween, isoDay } from '../lib/day'

/** Un an avant ce jour, au format AAAA-MM-JJ (le 29 février retombe au 28). */
export function yearAgo(today: string): string {
  const y = Number(today.slice(0, 4)) - 1
  const md = today.slice(5)
  if (md === '02-29') return `${y}-02-28`
  return `${y}-${md}`
}

export interface MemoryTrip {
  id: string
  title: string
  destination: string | null
  cover_emoji: string | null
  start_date: string | null
  end_date: string | null
  status: string
}

export interface MemoryWatch {
  id: string
  title: string
  kind: string
  status: string
  watched_at: string | null
}

export type Memory =
  | { kind: 'trip'; day: string; trip: MemoryTrip; dayNumber: number; dayCount: number; done: string[] }
  | { kind: 'watch'; day: string; item: MemoryWatch; ratings: { user_id: string; rating: number }[] }

/** Le voyage dont les dates couvrent ce jour-là (une idée de voyage ne compte pas). */
export function tripOn(trips: readonly MemoryTrip[], day: string): MemoryTrip | null {
  return (
    trips.find((t) => {
      if (t.status === 'idea' || !t.start_date) return false
      const end = t.end_date ?? t.start_date
      return t.start_date <= day && day <= end
    }) ?? null
  )
}

/** Le titre marqué vu ce jour-là (jour local), hors titres abandonnés. */
export function watchedOn(items: readonly MemoryWatch[], day: string): MemoryWatch | null {
  return items.find((i) => i.status !== 'dropped' && i.watched_at !== null && isoDay(new Date(i.watched_at)) === day) ?? null
}

/** Jour n sur N d'un voyage. */
export function tripDay(trip: MemoryTrip, day: string): { dayNumber: number; dayCount: number } {
  const start = trip.start_date ?? day
  return { dayNumber: daysBetween(start, day) + 1, dayCount: daysBetween(start, trip.end_date ?? start) + 1 }
}
