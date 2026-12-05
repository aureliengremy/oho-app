import { describe, expect, it } from 'vitest'
import { currentFragment, dropFragment, formatQuantity, isPastedList, parseQuickAdd } from './parse'

describe('parseQuickAdd', () => {
  it('lit l’importance en fin de mot : « ! » Important, « !! » Urgent', () => {
    expect(parseQuickAdd('lait !!, café!, 3 avocats !, pain')).toEqual([
      { label: 'Lait', quantity: null, priority: 2 },
      { label: 'Café', quantity: null, priority: 1 },
      { label: 'Avocats', quantity: '3', priority: 1 },
      { label: 'Pain', quantity: null, priority: 0 },
    ])
    expect(parseQuickAdd('!!')).toEqual([])
  })

  it('lit une liste collée : puces, numéros et lignes vides en moins', () => {
    expect(parseQuickAdd('- Lait\n• 3 avocats\n\n1. pain\n2) Beurre\n[ ] sel')).toEqual([
      { label: 'Lait', quantity: null, priority: 0 },
      { label: 'Avocats', quantity: '3', priority: 0 },
      { label: 'Pain', quantity: null, priority: 0 },
      { label: 'Beurre', quantity: null, priority: 0 },
      { label: 'Sel', quantity: null, priority: 0 },
    ])
    expect(isPastedList('lait')).toBe(false)
    expect(isPastedList('lait\n\n')).toBe(false)
    expect(isPastedList('lait\r\nœufs')).toBe(true)
  })

  it('sépare sur la virgule et met une majuscule', () => {
    expect(parseQuickAdd('lait, œufs,pain')).toEqual([
      { label: 'Lait', quantity: null, priority: 0 },
      { label: 'Œufs', quantity: null, priority: 0 },
      { label: 'Pain', quantity: null, priority: 0 },
    ])
  })

  it('lit une quantité devant ou derrière', () => {
    expect(parseQuickAdd('3 avocats; bananes x6; citrons ×2')).toEqual([
      { label: 'Avocats', quantity: '3', priority: 0 },
      { label: 'Bananes', quantity: '6', priority: 0 },
      { label: 'Citrons', quantity: '2', priority: 0 },
    ])
  })

  it('garde les unités et les pourcentages dans le libellé', () => {
    expect(parseQuickAdd('2 L de lait, Lait 2 %, 500 g beurre').map((e) => e.label)).toEqual([
      '2 L de lait',
      'Lait 2 %',
      '500 g beurre',
    ])
  })

  it('ignore les vides et les doublons', () => {
    expect(parseQuickAdd(' , lait,, Lait ,  ')).toEqual([{ label: 'Lait', quantity: null, priority: 0 }])
  })
})

describe('saisie en cours', () => {
  it('isole le dernier morceau et sait le retirer', () => {
    expect(currentFragment('œufs, fr')).toBe('fr')
    expect(dropFragment('œufs, fr')).toBe('œufs, ')
    expect(dropFragment('fr')).toBe('')
  })
})

describe('formatQuantity', () => {
  it('préfixe les nombres seuls', () => {
    expect(formatQuantity('3')).toBe('×3')
    expect(formatQuantity('2 L')).toBe('2 L')
    expect(formatQuantity('  ')).toBeNull()
  })
})
