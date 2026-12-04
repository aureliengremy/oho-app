import { describe, expect, it } from 'vitest'
import { tripDay, tripOn, watchedOn, yearAgo, type MemoryTrip, type MemoryWatch } from './memory'

const trip = (patch: Partial<MemoryTrip>): MemoryTrip => ({ id: 't', title: 'New York', destination: null, cover_emoji: '🗽', start_date: '2025-12-02', end_date: '2025-12-06', status: 'done', ...patch })

describe('il y a un an', () => {
  it('recule d’un an, le 29 février retombe au 28', () => {
    expect(yearAgo('2026-12-04')).toBe('2025-12-04')
    expect(yearAgo('2028-02-29')).toBe('2027-02-28')
  })

  it('trouve le voyage de ce jour-là, chaque jour du séjour, jamais une idée', () => {
    expect(tripOn([trip({})], '2025-12-04')?.id).toBe('t')
    expect(tripOn([trip({})], '2025-12-06')?.id).toBe('t')
    expect(tripOn([trip({})], '2025-12-07')).toBeNull()
    expect(tripOn([trip({ status: 'idea' })], '2025-12-04')).toBeNull()
    expect(tripOn([trip({ end_date: null, start_date: '2025-12-04' })], '2025-12-04')?.id).toBe('t')
    expect(tripDay(trip({}), '2025-12-04')).toEqual({ dayNumber: 3, dayCount: 5 })
  })

  it('trouve un titre vu ce jour-là, pas un titre abandonné', () => {
    const item = (patch: Partial<MemoryWatch>): MemoryWatch => ({ id: 'w', title: 'Aftersun', kind: 'movie', status: 'watched', watched_at: '2025-12-04T20:30:00', ...patch })
    expect(watchedOn([item({})], '2025-12-04')?.id).toBe('w')
    expect(watchedOn([item({ status: 'dropped' })], '2025-12-04')).toBeNull()
    expect(watchedOn([item({ watched_at: null })], '2025-12-04')).toBeNull()
  })
})
