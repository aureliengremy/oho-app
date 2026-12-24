import type { CSSProperties } from 'react'

/**
 * Lot 21 : l'agenda en couleurs. Google ne transmet ni couleur ni étiquette dans l'adresse iCal :
 * la catégorie se devine aux mots du titre, ou à l'emoji posé en tête du titre dans Google (il l'emporte).
 * Le prénom (ou les initiales) d'un membre dans le titre affiche son avatar.
 */

export type CategoryKey = 'sante' | 'voyage' | 'travail' | 'sport' | 'fete' | 'resto' | 'famille' | 'maison'

interface Category {
  label: string
  emoji: string
  /** Mots cherchés sans accents ni majuscules ; « * » final = début de mot (anniv* → anniversaire). */
  words: string[]
  /** Emojis qui, en tête de titre, forcent la catégorie. */
  emojis: string[]
}

/** Dans l'ordre de priorité : « Vol pour le mariage » est un voyage. */
export const categories: Record<CategoryKey, Category> = {
  sante: {
    label: 'Santé',
    emoji: '🩺',
    words: ['medecin*', 'dentiste*', 'osteo*', 'physio*', 'docteur*', 'pharmacie*', 'vaccin*', 'prise de sang', 'kine*', 'clinique*', 'hopital*', 'optometriste*', 'psy*', 'massotherapie*', 'massage*'],
    emojis: ['🩺', '💊', '🦷', '🏥', '💉'],
  },
  voyage: {
    label: 'Voyages',
    emoji: '✈️',
    words: ['vol', 'avion*', 'train*', 'hotel*', 'voyage*', 'vacances', 'chalet*', 'road trip', 'aeroport*', 'airbnb', 'croisiere*', 'camping*', 'week-end a*', 'weekend a*'],
    emojis: ['✈️', '🏖️', '🧳', '🚆', '🏕️', '🏔️', '🗺️', '🚗'],
  },
  travail: {
    label: 'Travail',
    emoji: '💼',
    words: ['reunion*', 'travail', 'boulot', 'bureau', 'client*', 'point d*', 'rentree', 'entrevue*', 'formation*', 'conference*', 'teletravail'],
    emojis: ['💼', '🖥️', '📊'],
  },
  sport: {
    label: 'Sport',
    emoji: '🏃',
    words: ['yoga', 'course a pied', 'jogging', 'gym*', 'piscine*', 'natation', 'foot*', 'rando*', 'velo*', 'escalade', 'pilates', 'crossfit', 'tennis', 'badminton', 'ski*', 'patin*', 'hockey', 'muscu*', 'sport*', 'danse*'],
    emojis: ['🏃', '🧘', '🏊', '🚴', '⛷️', '🎾', '⚽', '🏋️', '🧗'],
  },
  fete: {
    label: 'Fêtes',
    emoji: '🎉',
    words: ['anniv*', 'fete*', 'reveillon*', 'noel', 'soiree*', 'party', 'mariage*', 'bapteme*', 'pendaison de cremaillere', 'paques', 'nouvel an', 'saint-valentin', 'st-valentin', 'halloween'],
    emojis: ['🎂', '🎉', '🎄', '🥳', '🎁', '💍', '🎃', '🎆'],
  },
  resto: {
    label: 'Sorties',
    emoji: '🍽️',
    words: ['resto*', 'restaurant*', 'diner', 'souper', 'dejeuner', 'brunch', 'cafe', 'bar', 'apero*', 'cinema', 'cine', 'spectacle*', 'concert*', 'theatre', 'expo*', 'musee*', 'pique-nique', 'bistro*', 'pizza'],
    emojis: ['🍽️', '🍷', '🍕', '🍣', '🍻', '☕', '🎬', '🎭', '🎵', '🎤'],
  },
  famille: {
    label: 'Famille & amis',
    emoji: '👨‍👩‍👧',
    words: ['parents', 'maman', 'papa', 'famille', 'mamie', 'papi', 'grand-mere', 'grand-pere', 'belle-mere', 'beau-pere', 'cousin*', 'neveu*', 'niece*', 'bebe', 'amis'],
    emojis: ['👨‍👩‍👧', '👪', '👵', '👴', '👶', '🫂'],
  },
  maison: {
    label: 'Maison',
    emoji: '🏠',
    words: ['menage', 'cadeaux', 'plombier', 'electricien', 'demenag*', 'epicerie', 'jardin*', 'lessive', 'livraison', 'travaux', 'reparation*', 'garage', 'poubelles', 'recyclage', 'loyer', 'impots'],
    emojis: ['🏠', '🧹', '🛠️', '📦', '🪴'],
  },
}

export const categoryKeys = Object.keys(categories) as CategoryKey[]

/** Une personne de l'espace, reconnue à son prénom ou à ses initiales (en capitales) dans un titre. */
export interface Person {
  id: string
  name: string
  initials?: string | null
}

export interface EventLook {
  /** null : aucune catégorie reconnue, l'événement garde le style d'avant (point bleu). */
  category: CategoryKey | null
  /** L'icône : l'emoji de tête du titre s'il y en a un, sinon celui de la catégorie. */
  emoji: string | null
  /** Le titre affiché, sans l'emoji de tête ni le prénom qui l'ouvre ou le termine. */
  title: string
  /** Les membres nommés dans le titre ; vide : c'est pour vous deux. */
  who: string[]
  /** Pourquoi cette catégorie : le mot trouvé, ou l'emoji. */
  reason: string | null
  /** Un grand moment (voyage, anniversaire) : il a droit au compte à rebours. */
  milestone: boolean
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('fr')
    .replace(/[’']/g, "'")

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const wordRegex = new Map<string, RegExp>()
function wordPattern(word: string): RegExp {
  let re = wordRegex.get(word)
  if (!re) {
    const prefix = word.endsWith('*')
    const body = escape(prefix ? word.slice(0, -1) : word)
    re = new RegExp(`(^|[^\\p{L}\\p{N}])${body}${prefix ? '' : '(?![\\p{L}\\p{N}])'}`, 'u')
    wordRegex.set(word, re)
  }
  return re
}

/** L'emoji (avec ses variantes et assemblages) qui ouvre le titre, et le reste. */
const leading = /^\s*((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u200D(?:\p{Extended_Pictographic})|[\u{1F3FB}-\u{1F3FF}]|\p{Regional_Indicator})*)\s*/u

const strip = (emoji: string) => emoji.replace(/\uFE0F/g, '')

/** Les petits mots qui lient un prénom à la phrase : il reste alors dans le titre. */
const LINKS = /(?:^|\s)(?:de|du|d[’']|avec|chez|pour|et|à|a|au|aux|par|sans)$/iu

const MILESTONE_WORDS = ['anniv*', 'mariage*']
const MILESTONE_EMOJIS = ['🎂', '💍', '🥳']

/** Ce que l'agenda montre d'un titre Google : catégorie, icône, titre nettoyé, qui. */
export function lookOf(rawTitle: string, people: readonly Person[] = []): EventLook {
  let title = rawTitle.trim()
  let emoji: string | null = null
  const lead = leading.exec(title)
  if (lead && lead[0].trim() !== title) {
    emoji = lead[1]
    title = title.slice(lead[0].length).trim()
  }

  // Qui : un prénom, ou des initiales en capitales comme mot isolé.
  const who: string[] = []
  const folded = () => fold(title)
  for (const person of people) {
    const first = person.name.trim().split(/\s+/)[0]
    const byName = first.length >= 2 && wordPattern(fold(first)).test(folded())
    const byInitials = !!person.initials && person.initials.length >= 2 && new RegExp(`(^|[^\\p{L}])${escape(person.initials.toUpperCase())}(?![\\p{L}])`, 'u').test(title)
    if (!byName && !byInitials) continue
    who.push(person.id)
    // Le prénom ou les initiales qui ouvrent (« Aurélien : dentiste ») ou terminent (« Dentiste (AL) ») le titre s'effacent.
    for (const token of [first, person.initials ?? ''].filter((t) => t.length >= 2)) {
      const t = escape(token)
      const flags = token === person.initials ? 'u' : 'iu'
      const start = new RegExp(`^${t}\\s*[:\\-–—·]\\s*`, flags)
      const end = new RegExp(`(\\s*[\\-–—·:]\\s*|\\s*\\(\\s*|\\s+)${t}\\s*\\)?$`, flags)
      let next = title.replace(start, '')
      const tail = end.exec(next)
      // « Dentiste Aurélien » perd le prénom ; « Dîner avec Auriane » ou « chez les parents d'Auriane » le gardent.
      if (tail && (tail[1].trim() !== '' || !LINKS.test(next.slice(0, tail.index)))) next = next.slice(0, tail.index)
      next = next.trim()
      if (next.length > 0) title = next
    }
  }
  if (title) title = title.charAt(0).toLocaleUpperCase('fr') + title.slice(1)

  // La catégorie : l'emoji de tête d'abord, sinon le premier mot reconnu, dans l'ordre de priorité.
  let category: CategoryKey | null = null
  let reason: string | null = null
  if (emoji) {
    const e = strip(emoji)
    category = categoryKeys.find((k) => categories[k].emojis.some((x) => strip(x) === e)) ?? null
    if (category) reason = emoji
  }
  if (!category) {
    const text = fold(rawTitle)
    for (const key of categoryKeys) {
      const word = categories[key].words.find((w) => wordPattern(w).test(text))
      if (word) {
        category = key
        reason = word.replace(/\*$/, '')
        break
      }
    }
  }

  const text = fold(rawTitle)
  const milestone =
    category === 'voyage' ||
    (!!emoji && MILESTONE_EMOJIS.includes(strip(emoji))) ||
    (category === 'fete' && MILESTONE_WORDS.some((w) => wordPattern(w).test(text)))

  return { category, emoji: emoji ?? (category ? categories[category].emoji : null), title: title || rawTitle, who, reason, milestone }
}

/** Les variables CSS de la couleur d'une catégorie (text-cat, bg-cat-tint…) ; rien sans catégorie. */
export function categoryStyle(category: CategoryKey | null): CSSProperties | undefined {
  if (!category) return undefined
  return { '--cc': `var(--c-${category})`, '--ct': `var(--c-${category}-t)` } as CSSProperties
}
