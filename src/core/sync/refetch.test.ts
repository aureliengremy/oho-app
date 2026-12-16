import { describe, expect, it } from 'vitest'
import { isSettled, refetchOnOpen } from './useSync'

const at = (dataUpdatedAt: number) => ({ state: { dataUpdatedAt } }) as Parameters<typeof refetchOnOpen>[0]

describe('relecture à l’ouverture d’un écran', () => {
  it('relit toujours le cache venu de l’appareil, et seulement s’il a vieilli ce qui a été lu depuis', () => {
    expect(refetchOnOpen(at(0))).toBe('always')
    expect(refetchOnOpen(at(Date.now() + 1))).toBe(true)
  })

  it('tient pour sûr ce qui a été lu depuis l’ouverture de l’app et n’a pas changé', () => {
    const base = { isFetchedAfterMount: false, fetchStatus: 'idle', isError: false, isStale: false }
    expect(isSettled({ ...base, dataUpdatedAt: Date.now() + 1 })).toBe(true)
    // Cache de l'appareil : il faut attendre la relecture avant de conclure « introuvable ».
    expect(isSettled({ ...base, dataUpdatedAt: 0 })).toBe(false)
    // Invalidé par le temps réel : la relecture est en route.
    expect(isSettled({ ...base, dataUpdatedAt: Date.now() + 1, isStale: true, fetchStatus: 'fetching' })).toBe(false)
  })
})
