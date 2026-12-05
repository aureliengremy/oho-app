import type { Tables } from '@/core/db/database.types'

/**
 * Sous-listes (lot 18) : un élément de checklist peut être un groupe (« Valise ») qui contient ses
 * propres éléments, sur un seul niveau. La base tient la coche du groupe (cochée quand tous ses
 * éléments le sont) ; ces fonctions font le même calcul côté app pour l'affichage optimiste.
 */
type Row = Pick<Tables<'checklist_item'>, 'id' | 'parent_id' | 'is_group' | 'checked' | 'checked_by' | 'checked_at' | 'sort_order'>

const bySortOrder = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order

/** Les éléments de premier niveau (simples ou groupes). */
export function topLevel<T extends Row>(items: readonly T[]): T[] {
  return items.filter((i) => !i.parent_id)
}

/** Les éléments d'un groupe, dans leur ordre. */
export function childrenOf<T extends Row>(items: readonly T[], groupId: string): T[] {
  return items.filter((i) => i.parent_id === groupId).sort(bySortOrder)
}

/** Avancement d'un groupe : combien de ses éléments sont cochés. */
export function groupCount(items: readonly Row[], groupId: string): { done: number; total: number } {
  const kids = items.filter((i) => i.parent_id === groupId)
  return { done: kids.filter((i) => i.checked).length, total: kids.length }
}

/**
 * Ce qui compte dans une progression : les éléments simples et ceux des groupes, pas les groupes
 * eux-mêmes (une valise à moitié faite pèse à moitié). Un groupe vide compte comme un élément.
 */
export function countable<T extends { id?: string; parent_id?: string | null; is_group?: boolean }>(items: readonly T[]): T[] {
  const parents = new Set(items.filter((i) => i.parent_id).map((i) => i.parent_id))
  return items.filter((i) => !(i.is_group && parents.has(i.id)))
}

/**
 * Recalcule la coche de chaque groupe qui a des éléments, comme le fait la base : coché quand tous
 * le sont, par qui a coché le dernier. Renvoie le même tableau si rien ne change.
 */
export function syncGroups<T extends Row>(items: T[]): T[] {
  const kids = new Map<string, T[]>()
  for (const i of items) if (i.parent_id) kids.set(i.parent_id, [...(kids.get(i.parent_id) ?? []), i])
  if (kids.size === 0) return items
  let changed = false
  const result = items.map((item) => {
    const children = kids.get(item.id)
    if (!item.is_group || !children) return item
    const checked = children.every((c) => c.checked)
    if (checked === item.checked) return item
    changed = true
    const last = checked
      ? [...children].sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? ''))[0]
      : undefined
    return { ...item, checked, checked_by: last?.checked_by ?? null, checked_at: last?.checked_at ?? null }
  })
  return changed ? result : items
}

/** Un groupe et ses éléments : supprimer ou restaurer l'un emporte les autres. */
export function withChildren<T extends Row>(items: readonly T[], item: T): T[] {
  return item.is_group ? [item, ...items.filter((i) => i.parent_id === item.id)] : [item]
}
