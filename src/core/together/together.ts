import { daysBetween } from '../lib/day'

/** Mois entiers entre deux dates AAAA-MM-JJ (le jour pris en compte). */
function wholeMonths(since: string, day: string): number {
  const [y1, m1, d1] = since.split('-').map(Number)
  const [y2, m2, d2] = day.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0)
}

/** La date + k mois, ramenée au dernier jour du mois si besoin (31 janvier + 1 mois = 28 février). */
function addMonths(since: string, k: number): string {
  const [y, m, d] = since.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + k, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

/**
 * Le jalon du jour, ou null. Même règle que `private.together_milestone` en base :
 * 100 et 500 jours, chaque millier de jours, chaque année et chaque demi-année (6, 18, 30 mois…).
 */
export function milestone(since: string | null, day: string): string | null {
  if (!since) return null
  const days = daysBetween(since, day)
  if (days <= 0) return null
  if (days === 100 || days === 500 || days % 1000 === 0) return `${thousands(days)} jours`
  const months = wholeMonths(since, day)
  for (const k of [months, months + 1]) {
    if (k > 0 && k % 6 === 0 && addMonths(since, k) === day) {
      if (k % 12 === 0) return k === 12 ? '1 an' : `${k / 12} ans`
      return `${k} mois`
    }
  }
  return null
}

/** « 2 ans et 8 mois », « 5 mois », « 12 jours » : depuis combien de temps, en clair. */
export function togetherFor(since: string, day: string): string | null {
  const days = daysBetween(since, day)
  if (days < 0) return null
  const months = wholeMonths(since, day)
  if (months < 1) return days <= 1 ? (days === 0 ? 'aujourd’hui' : '1 jour') : `${days} jours`
  const years = Math.floor(months / 12)
  const rest = months % 12
  const y = years === 0 ? '' : years === 1 ? '1 an' : `${years} ans`
  const m = rest === 0 ? '' : `${rest} mois`
  return [y, m].filter(Boolean).join(' et ')
}
