import { describe, expect, it } from 'vitest'
import { milestone, togetherFor } from './together'

describe('ensemble depuis', () => {
  it('fête les mêmes jalons que la base', () => {
    expect(milestone('2024-03-01', '2024-06-09')).toBe('100 jours')
    expect(milestone('2023-01-01', '2025-09-27')).toBe('1 000 jours')
    expect(milestone('2024-03-01', '2025-03-01')).toBe('1 an')
    expect(milestone('2022-03-01', '2025-03-01')).toBe('3 ans')
    expect(milestone('2024-03-01', '2024-09-01')).toBe('6 mois')
    expect(milestone('2024-03-01', '2025-09-01')).toBe('18 mois')
    expect(milestone('2024-02-29', '2025-02-28')).toBe('1 an')
    expect(milestone('2024-03-01', '2024-12-01')).toBeNull()
    expect(milestone('2024-03-01', '2024-03-01')).toBeNull()
    expect(milestone(null, '2024-03-01')).toBeNull()
  })

  it('dit la durée en clair', () => {
    expect(togetherFor('2024-04-10', '2026-12-04')).toBe('2 ans et 7 mois')
    expect(togetherFor('2025-12-04', '2026-12-04')).toBe('1 an')
    expect(togetherFor('2026-07-01', '2026-12-04')).toBe('5 mois')
    expect(togetherFor('2026-11-22', '2026-12-04')).toBe('12 jours')
    expect(togetherFor('2026-12-05', '2026-12-04')).toBeNull()
  })
})
