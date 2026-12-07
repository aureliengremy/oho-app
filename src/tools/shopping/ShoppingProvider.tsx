import { useMemo, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '@/core/client'
import type { TablesInsert } from '@/core/db/database.types'
import { useHousehold } from '@/core/household/useHousehold'
import { uuidv7 } from '@/core/lib/uuid'
import { overlay, type OutboxOp } from '@/core/sync/outbox'
import { useLiveQuery, useSync } from '@/core/sync/useSync'
import { useOptimisticWrites } from '@/core/sync/useOptimisticWrites'
import { nextSortOrder, movedSortOrder, type Category, type Item, type ShoppingData, type ShoppingList } from './model'
import { labelKey, parseQuickAdd } from '@/core/checklist/parse'
import { asPriority } from '@/core/checklist/priority'
import { childrenOf, syncGroups, withChildren } from '@/core/checklist/tree'
import { catalogKey, fetchCatalog, fetchShopping, shoppingKey, writes } from './queries'
import { ShoppingContext, type AddResult, type ShoppingValue } from './useShopping'

const now = () => new Date().toISOString()

const ITEMS = 'checklist_item'

/** Les articles vus par l'écran : ceux du serveur, avec les écritures en attente, sans les supprimés. */
function withOutbox(data: ShoppingData, outbox: readonly OutboxOp[]): ShoppingData {
  if (!outbox.some((op) => op.table === ITEMS)) return data
  // Hors ligne, la base n'a pas encore recoché les sous-listes : on fait le même calcul ici.
  return { ...data, items: syncGroups(overlay(data.items, outbox, ITEMS).filter((i) => !i.deleted_at)) }
}

/**
 * Données et écritures de l'outil Courses, optimistes (voir `useOptimisticWrites`).
 */
export function ShoppingProvider({ children }: { children: ReactNode }) {
  const client = useClient()
  const queryClient = useQueryClient()
  const { household, me } = useHousehold()
  const myId = me?.profile.id ?? null
  const key = shoppingKey(household.id)
  const { outbox } = useSync()

  const query = useLiveQuery({
    tables: ['checklist', 'checklist_item', 'shopping_category'],
    queryKey: key,
    queryFn: () => fetchShopping(client, household.id),
  })
  const catalogQuery = useLiveQuery({
    tables: ['catalog_item'],
    queryKey: catalogKey(household.id),
    queryFn: () => fetchCatalog(client, household.id),
  })

  const { write, error, dismissError } = useOptimisticWrites<ShoppingData>(key)
  const data = useMemo(() => (query.data ? withOutbox(query.data, outbox) : undefined), [query.data, outbox])
  const pending = useMemo(
    () => new Set(outbox.filter((op) => op.table === ITEMS).map((op) => op.rowId)),
    [outbox],
  )

  const value = useMemo<ShoppingValue>(() => {
    const current = () =>
      withOutbox(queryClient.getQueryData<ShoppingData>(key) ?? { lists: [], items: [], categories: [] }, outbox)
    const op = (rowId: string, patch: Record<string, unknown>): OutboxOp => ({
      id: uuidv7(),
      kind: 'update',
      table: ITEMS,
      rowId,
      patch,
      queuedAt: now(),
    })
    const catalog = catalogQuery.data ?? []
    const mapItems = (data: ShoppingData, ids: ReadonlySet<string>, patch: Partial<Item>): ShoppingData => ({
      ...data,
      items: syncGroups(data.items.map((i) => (ids.has(i.id) ? { ...i, ...patch } : i))),
    })
    const insertOp = (row: TablesInsert<'checklist_item'>): OutboxOp => ({
      id: uuidv7(),
      kind: 'insert',
      table: ITEMS,
      rowId: row.id!,
      row: { ...row, note: row.note ?? null, checked: false },
      queuedAt: now(),
    })
    const toInsert = (r: Item): TablesInsert<'checklist_item'> => ({
      id: r.id,
      household_id: r.household_id,
      checklist_id: r.checklist_id,
      parent_id: r.parent_id,
      is_group: r.is_group,
      label: r.label,
      quantity: r.quantity,
      category_id: r.category_id,
      priority: r.priority,
      sort_order: r.sort_order,
    })
    const checkedPatch = (checked: boolean): Partial<Item> => ({
      checked,
      checked_by: checked ? myId : null,
      checked_at: checked ? now() : null,
    })

    return {
      data,
      updatedAt: query.dataUpdatedAt,
      pending,
      catalog,
      isPending: query.isPending,
      isError: query.isError,
      refetch: () => void query.refetch(),
      error,
      dismissError,

      addEntries(listId, entries, parentId = null) {
        const data = current()
        // On compare au même niveau : « Chips » peut être dans la liste et dans « Apéro ».
        const inList = data.items.filter((i) => i.checklist_id === listId && (i.parent_id ?? null) === parentId)
        const byKey = new Map(inList.map((i) => [labelKey(i.label), i]))
        const fromCatalog = new Map(catalog.map((c) => [c.label_key, c]))
        const result: AddResult = { added: [], restored: [], skipped: [], raised: [], addedIds: [], restoredIds: [] }
        // Ressortis du panier ou montés en importance : chacun avec son importance d'arrivée.
        const restore: { item: Item; priority: number }[] = []
        const raise: { item: Item; priority: number }[] = []
        const rows: Item[] = []
        let order = nextSortOrder(inList)
        for (const entry of entries) {
          const k = labelKey(entry.label)
          const existing = byKey.get(k)
          if (existing && !existing.checked && entry.priority > asPriority(existing.priority)) {
            // « lait !! » alors que le lait est déjà sur la liste : il devient urgent.
            raise.push({ item: existing, priority: entry.priority })
            result.raised.push(existing.label)
          } else if (existing && !existing.checked) {
            result.skipped.push(existing.label)
          } else if (existing) {
            restore.push({ item: existing, priority: entry.priority })
            result.restored.push(existing.label)
            result.restoredIds.push(existing.id)
          } else {
            const known = fromCatalog.get(k)
            const label = known?.label ?? entry.label
            const stamp = now()
            rows.push({
              id: uuidv7(),
              household_id: household.id,
              checklist_id: listId,
              parent_id: parentId,
              is_group: false,
              label,
              quantity: entry.quantity,
              note: null,
              category_id: known?.default_category_id ?? null,
              catalog_item_id: known?.id ?? null,
              checked: false,
              checked_by: null,
              checked_at: null,
              priority: entry.priority,
              sort_order: order++,
              created_at: stamp,
              updated_at: stamp,
              created_by: myId,
              updated_by: myId,
              deleted_at: null,
            })
            result.added.push(label)
            result.addedIds.push(rows[rows.length - 1].id)
          }
        }
        if (rows.length === 0 && restore.length === 0 && raise.length === 0) return result

        // Ressortis du panier (décochés, avec l'importance demandée) ou montés en importance.
        const changed = [
          ...restore.map(({ item, priority }) => ({ id: item.id, patch: { ...checkedPatch(false), priority } })),
          ...raise.map(({ item, priority }) => ({ id: item.id, patch: { priority } })),
        ]
        const byId = new Map(changed.map((c) => [c.id, c.patch]))
        const inserts = rows.map(toInsert)
        write(
          (d) => ({ ...d, items: syncGroups([...d.items.map((i) => (byId.has(i.id) ? { ...i, ...byId.get(i.id) } : i)), ...rows]) }),
          async () => {
            if (rows.length > 0) {
              await writes.insertItems(client, inserts)
              void queryClient.invalidateQueries({ queryKey: catalogKey(household.id) })
            }
            for (const { item, priority } of restore) await writes.updateItems(client, [item.id], { checked: false, priority })
            for (const { item, priority } of raise) await writes.updateItems(client, [item.id], { priority })
          },
          rows.length + changed.length > 1 ? 'Les articles n’ont pas été ajoutés. Réessaie.' : 'L’article n’a pas été ajouté. Réessaie.',
          [
            ...inserts.map(insertOp),
            ...changed.map((c) => op(c.id, c.patch)),
          ],
        )
        return result
      },

      toggle(item) {
        const kids = item.is_group ? childrenOf(current().items, item.id) : []
        // Un groupe qui a des éléments se coche par eux : l'anneau coche tout ce qui reste,
        // ou décoche tout quand c'est fini. La base recoche le groupe d'elle-même.
        const checked = !item.checked
        const targets = kids.length > 0 ? kids.filter((k) => k.checked !== checked) : [item]
        if (targets.length === 0) return []
        const ids = targets.map((t) => t.id)
        // Coché, l'article redevient Normal (lot 19) ; « Annuler » lui rend son importance (restoreChecks).
        const patch = checked ? { ...checkedPatch(true), priority: 0 } : checkedPatch(false)
        write(
          (d) => mapItems(d, new Set(ids), patch),
          () => writes.updateItems(client, ids, checked ? { checked, priority: 0 } : { checked }),
          `« ${item.label} » n’a pas été ${checked ? 'coché' : 'décoché'}. Réessaie.`,
          // En file, on garde qui et quand pour l'affichage ; le serveur les repose de toute façon.
          ids.map((id) => op(id, patch)),
        )
        return targets
      },

      restoreChecks(previous) {
        for (const checked of [true, false]) {
          const rows = previous.filter((p) => !!p.checked === checked)
          if (rows.length === 0) continue
          const byId = new Map(rows.map((r) => [r.id, r]))
          const back = (i: Item) => ({ checked: i.checked, checked_by: i.checked_by, checked_at: i.checked_at, priority: asPriority(i.priority) })
          // Une écriture par importance : chacun retrouve la sienne.
          const byPriority = new Map<number, string[]>()
          for (const r of rows) byPriority.set(asPriority(r.priority), [...(byPriority.get(asPriority(r.priority)) ?? []), r.id])
          write(
            (d) => ({ ...d, items: syncGroups(d.items.map((i) => (byId.has(i.id) ? { ...i, ...back(byId.get(i.id)!) } : i))) }),
            async () => {
              for (const [priority, ids] of byPriority) await writes.updateItems(client, ids, { checked, priority })
            },
            'Le geste n’a pas été annulé. Réessaie.',
            rows.map((r) => op(r.id, back(r))),
          )
        }
      },

      updateItem(item, patch, sub) {
        const all = current().items
        const kids = childrenOf(all, item.id)
        const becomesGroup = sub?.on === true && !item.is_group && !item.parent_id
        const endsGroup = sub?.on === false && item.is_group
        const fields: Partial<Item> = { ...patch }
        if (becomesGroup) Object.assign(fields, { is_group: true, quantity: null })
        if (endsGroup) fields.is_group = false
        let added: Item[] = []
        if (sub?.on && (becomesGroup || kids.length === 0) && sub.text.trim()) {
          const known = new Set(kids.map((k) => labelKey(k.label)))
          let order = nextSortOrder(kids)
          const stamp = now()
          added = parseQuickAdd(sub.text)
            .filter((e) => !known.has(labelKey(e.label)))
            .map((e) => ({
              id: uuidv7(),
              household_id: household.id,
              checklist_id: item.checklist_id,
              parent_id: item.id,
              is_group: false,
              label: e.label,
              quantity: e.quantity,
              note: null,
              category_id: null,
              catalog_item_id: null,
              checked: false,
              checked_by: null,
              checked_at: null,
              priority: e.priority,
              sort_order: order++,
              created_at: stamp,
              updated_at: stamp,
              created_by: myId,
              updated_by: myId,
              deleted_at: null,
            }))
        }
        const dropped = endsGroup && !sub?.keep ? kids : []
        const kept = endsGroup && sub?.keep ? kids : []
        let order = nextSortOrder(all.filter((i) => i.checklist_id === item.checklist_id && !i.parent_id))
        // Gardés, les éléments remontent dans la liste, au rayon de leur ancien groupe.
        const keptPatch = new Map(kept.map((k) => [k.id, { parent_id: null, sort_order: order++, category_id: k.category_id ?? item.category_id }]))
        const deleted_at = now()
        const droppedIds = dropped.map((k) => k.id)
        const inserts = added.map(toInsert)
        write(
          (d) => ({
            ...d,
            items: syncGroups([
              ...d.items
                .filter((i) => !droppedIds.includes(i.id))
                .map((i) => (i.id === item.id ? { ...i, ...fields } : keptPatch.has(i.id) ? { ...i, ...keptPatch.get(i.id)! } : i)),
              ...added,
            ]),
          }),
          async () => {
            // Dans l'ordre que la base accepte : le groupe existe avant ses éléments, et il se
            // vide avant de redevenir un article simple.
            for (const [id, p] of keptPatch) await writes.updateItems(client, [id], p)
            if (droppedIds.length > 0) await writes.updateItems(client, droppedIds, { deleted_at })
            await writes.updateItems(client, [item.id], fields)
            // Le rayon choisi devient celui que le catalogue proposera la prochaine fois.
            if (patch.category_id !== undefined && patch.category_id !== item.category_id && item.catalog_item_id) {
              await writes.updateCatalog(client, item.catalog_item_id, { default_category_id: patch.category_id })
              void queryClient.invalidateQueries({ queryKey: catalogKey(household.id) })
            }
            if (inserts.length > 0) {
              await writes.insertItems(client, inserts)
              void queryClient.invalidateQueries({ queryKey: catalogKey(household.id) })
            }
          },
          'La modification n’a pas été enregistrée. Réessaie.',
          [
            ...[...keptPatch].map(([id, p]) => op(id, p)),
            ...droppedIds.map((id) => op(id, { deleted_at })),
            op(item.id, fields),
            ...inserts.map(insertOp),
          ],
        )
        return added.length
      },

      removeItem(item) {
        const deleted_at = now()
        const gone = new Set(withChildren(current().items, item).map((i) => i.id))
        write(
          (d) => ({ ...d, items: syncGroups(d.items.filter((i) => !gone.has(i.id))) }),
          // La base fait suivre les éléments d'un groupe supprimé ; hors ligne, la file les porte aussi.
          () => writes.updateItems(client, [item.id], { deleted_at }),
          `« ${item.label} » n’a pas été supprimé. Réessaie.`,
          [...gone].map((id) => op(id, { deleted_at })),
        )
      },

      restoreItems(items) {
        if (items.length === 0) return
        // Le groupe d'abord, ses éléments ensuite (la base les restaure aussi avec lui).
        const ordered = [...items].sort((a, b) => Number(!!a.parent_id) - Number(!!b.parent_id))
        const ids = ordered.map((i) => i.id)
        const known = new Set(ids)
        write(
          (d) => ({ ...d, items: syncGroups([...d.items.filter((i) => !known.has(i.id)), ...ordered.map((i) => ({ ...i, deleted_at: null }))]) }),
          () => writes.updateItems(client, ids, { deleted_at: null }),
          items.length > 1 ? 'Les articles ne sont pas revenus. Réessaie.' : `« ${items[0].label} » n’est pas revenu. Réessaie.`,
          ids.map((id) => op(id, { deleted_at: null })),
        )
      },

      clearChecked(listId) {
        write(
          (d) => {
            // Comme la base : le premier niveau coché part, avec les éléments de ses sous-listes.
            const cleared = new Set(d.items.filter((i) => i.checklist_id === listId && i.checked && !i.parent_id).map((i) => i.id))
            return { ...d, items: d.items.filter((i) => !cleared.has(i.id) && !(i.parent_id && cleared.has(i.parent_id))) }
          },
          () => writes.clearChecked(client, listId),
          'Le panier n’a pas été vidé. Réessaie.',
        )
      },

      createList(name) {
        const data = current()
        const stamp = now()
        const list: ShoppingList = {
          id: uuidv7(),
          household_id: household.id,
          kind: 'shopping',
          name,
          is_default: data.lists.length === 0,
          trip_id: null,
          sort_order: nextSortOrder(data.lists),
          archived_at: null,
          created_at: stamp,
          updated_at: stamp,
          created_by: myId,
          updated_by: myId,
          deleted_at: null,
        }
        write(
          (d) => ({ ...d, lists: [...d.lists, list] }),
          () =>
            writes.insertList(client, {
              id: list.id,
              household_id: list.household_id,
              kind: 'shopping',
              name: list.name,
              is_default: list.is_default,
              sort_order: list.sort_order,
            }),
          'La liste n’a pas été créée. Réessaie.',
        )
        return list.id
      },

      renameList(list, name) {
        write(
          (d) => ({ ...d, lists: d.lists.map((l) => (l.id === list.id ? { ...l, name } : l)) }),
          () => writes.updateList(client, list.id, { name }),
          'La liste n’a pas été renommée. Réessaie.',
        )
      },

      removeList(list) {
        write(
          (d) => ({ ...d, lists: d.lists.filter((l) => l.id !== list.id), items: d.items.filter((i) => i.checklist_id !== list.id) }),
          () => writes.updateList(client, list.id, { deleted_at: now() }),
          'La liste n’a pas été supprimée. Réessaie.',
        )
      },

      createCategory(name) {
        const data = current()
        const stamp = now()
        const category: Category = {
          id: uuidv7(),
          household_id: household.id,
          name,
          emoji: null,
          sort_order: nextSortOrder(data.categories),
          archived_at: null,
          created_at: stamp,
          updated_at: stamp,
          created_by: myId,
          updated_by: myId,
          deleted_at: null,
        }
        write(
          (d) => ({ ...d, categories: [...d.categories, category] }),
          () =>
            writes.insertCategory(client, {
              id: category.id,
              household_id: category.household_id,
              name,
              sort_order: category.sort_order,
            }),
          'Le rayon n’a pas été créé. Ce nom existe peut-être déjà.',
        )
      },

      renameCategory(category, name) {
        write(
          (d) => ({ ...d, categories: d.categories.map((c) => (c.id === category.id ? { ...c, name } : c)) }),
          () => writes.updateCategory(client, category.id, { name }),
          'Le rayon n’a pas été renommé. Ce nom existe peut-être déjà.',
        )
      },

      removeCategory(category) {
        write(
          (d) => ({ ...d, categories: d.categories.filter((c) => c.id !== category.id) }),
          () => writes.updateCategory(client, category.id, { deleted_at: now() }),
          'Le rayon n’a pas été supprimé. Réessaie.',
        )
      },

      moveCategory(category, direction) {
        const sorted = [...current().categories].sort((a, b) => a.sort_order - b.sort_order)
        const sort_order = movedSortOrder(sorted, sorted.findIndex((c) => c.id === category.id), direction)
        if (sort_order === null) return
        write(
          (d) => ({ ...d, categories: d.categories.map((c) => (c.id === category.id ? { ...c, sort_order } : c)) }),
          () => writes.updateCategory(client, category.id, { sort_order }),
          'L’ordre des rayons n’a pas été enregistré. Réessaie.',
        )
      },
    }
    // key est dérivée de household.id ; query et catalogQuery changent quand leurs données changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, queryClient, household.id, myId, data, pending, outbox, query.dataUpdatedAt, query.isPending, query.isError, catalogQuery.data, error, dismissError, write])

  return <ShoppingContext.Provider value={value}>{children}</ShoppingContext.Provider>
}
