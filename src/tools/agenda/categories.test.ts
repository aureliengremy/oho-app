import { describe, expect, it } from 'vitest'
import { lookOf } from './categories'

const people = [
  { id: 'al', name: 'Aurélien', initials: 'AL' },
  { id: 'an', name: 'Auriane', initials: 'AN' },
]

describe('lookOf : la catégorie devinée au titre', () => {
  it('reconnaît les mots sans accents ni majuscules', () => {
    expect(lookOf('Dîner chez Sophie').category).toBe('resto')
    expect(lookOf('RDV DENTISTE').category).toBe('sante')
    expect(lookOf('Vol Montréal → Lisbonne')).toMatchObject({ category: 'voyage', emoji: '✈️', milestone: true })
    expect(lookOf('Anniversaire de Léa')).toMatchObject({ category: 'fete', reason: 'anniv', milestone: true })
    expect(lookOf('Réveillon chez Max').milestone).toBe(false)
  })

  it('ne confond pas un mot avec le début d’un autre', () => {
    expect(lookOf('Volley au parc').category).not.toBe('voyage')
    expect(lookOf('Barbecue').category).toBeNull()
  })

  it('l’emoji de tête force la catégorie et sert d’icône', () => {
    expect(lookOf('🎂 Léa')).toMatchObject({ category: 'fete', emoji: '🎂', title: 'Léa', reason: '🎂', milestone: true })
    expect(lookOf('🍷 Réunion d’équipe')).toMatchObject({ category: 'resto', title: 'Réunion d’équipe' })
    expect(lookOf('💈 Coiffeur')).toMatchObject({ category: null, emoji: '💈', title: 'Coiffeur' })
    expect(lookOf('Coiffeur')).toMatchObject({ category: null, emoji: null })
  })

  it('le prénom ou les initiales affichent l’avatar et s’effacent en bout de titre', () => {
    expect(lookOf('Dentiste Aurélien', people)).toMatchObject({ title: 'Dentiste', who: ['al'] })
    expect(lookOf('Auriane : yoga', people)).toMatchObject({ title: 'Yoga', who: ['an'], category: 'sport' })
    expect(lookOf('Coiffeur (AN)', people)).toMatchObject({ title: 'Coiffeur', who: ['an'] })
    expect(lookOf('Réveillon chez les parents d’Auriane', people)).toMatchObject({ title: 'Réveillon chez les parents d’Auriane', who: ['an'] })
    expect(lookOf('Resto en amoureux', people).who).toEqual([])
    // « an » en minuscules n'est pas une initiale.
    expect(lookOf('Nouvel an', people).who).toEqual([])
  })
})
