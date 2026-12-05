/**
 * Importance d'une ligne (lot 18) : 0 Normal, 1 Important, 2 Urgent.
 * Partagée par les Courses, la checklist et les idées des projets.
 */
export type Priority = 0 | 1 | 2

export const priorityLabel: Record<Priority, string> = { 0: 'Normal', 1: 'Important', 2: 'Urgent' }

/** Ramène une valeur lue en base (smallint) à un niveau connu. */
export function asPriority(value: number | null | undefined): Priority {
  return value === 1 || value === 2 ? value : 0
}

/** « lait !! » → Urgent, « café ! » → Important ; le texte sans les points d'exclamation. */
export function splitPriority(text: string): { text: string; priority: Priority } {
  const match = /\s*(!{1,})\s*$/u.exec(text)
  if (!match) return { text, priority: 0 }
  return { text: text.slice(0, match.index), priority: match[1].length >= 2 ? 2 : 1 }
}

/** Les plus importants d'abord, l'ordre d'origine ensuite (tri stable). */
export function byPriority<T extends { priority?: number | null }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => asPriority(b.priority) - asPriority(a.priority))
}
