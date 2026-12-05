import { describe, expect, it } from 'vitest'
import { childrenOf, countable, groupCount, syncGroups, topLevel, withChildren } from './tree'

const row = (id: string, patch: Partial<{ parent_id: string | null; is_group: boolean; checked: boolean; checked_by: string | null; checked_at: string | null; sort_order: number }> = {}) => ({
  id,
  parent_id: null,
  is_group: false,
  checked: false,
  checked_by: null,
  checked_at: null,
  sort_order: 1,
  ...patch,
})

const valise = row('valise', { is_group: true })
const tshirts = row('tshirts', { parent_id: 'valise', checked: true, checked_by: 'a', checked_at: '2026-12-05T10:00:00Z', sort_order: 2 })
const pyjama = row('pyjama', { parent_id: 'valise', sort_order: 1 })
const passeports = row('passeports')
const items = [passeports, valise, tshirts, pyjama]

describe('sous-listes', () => {
  it('sépare le premier niveau et les éléments d’un groupe, dans leur ordre', () => {
    expect(topLevel(items).map((i) => i.id)).toEqual(['passeports', 'valise'])
    expect(childrenOf(items, 'valise').map((i) => i.id)).toEqual(['pyjama', 'tshirts'])
    expect(groupCount(items, 'valise')).toEqual({ done: 1, total: 2 })
  })

  it('compte les éléments des groupes, pas les groupes ; un groupe vide compte', () => {
    expect(countable(items).map((i) => i.id)).toEqual(['passeports', 'tshirts', 'pyjama'])
    expect(countable([row('vide', { is_group: true })]).map((i) => i.id)).toEqual(['vide'])
  })

  it('coche le groupe quand tous ses éléments le sont, par qui a coché le dernier', () => {
    expect(syncGroups(items)).toBe(items)
    const done = syncGroups([passeports, valise, tshirts, { ...pyjama, checked: true, checked_by: 'b', checked_at: '2026-12-05T11:00:00Z' }])
    expect(done.find((i) => i.id === 'valise')).toMatchObject({ checked: true, checked_by: 'b', checked_at: '2026-12-05T11:00:00Z' })
    const undone = syncGroups([{ ...valise, checked: true, checked_by: 'b', checked_at: 'x' }, tshirts, pyjama])
    expect(undone[0]).toMatchObject({ checked: false, checked_by: null, checked_at: null })
  })

  it('un groupe vide garde sa coche', () => {
    const empty = [row('vide', { is_group: true, checked: true })]
    expect(syncGroups(empty)).toBe(empty)
  })

  it('un groupe emporte ses éléments', () => {
    expect(withChildren(items, valise).map((i) => i.id)).toEqual(['valise', 'tshirts', 'pyjama'])
    expect(withChildren(items, passeports)).toEqual([passeports])
  })
})
