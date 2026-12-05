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
import { labelKey } from '@/core/checklist/parse'
import { asPriority } from '@/core/checklist/priority'
import { catalogKey, fetchCatalog, fetchShopping, shoppingKey, writes } from './queries'
import { ShoppingContext, type AddResult, type ShoppingValue } from './useShopping'

const now = () => new Date().toISOString()

const ITEMS = 'checklist_item'

/** Les articles vus par l'écran : ceux du serveur, avec les écritures en attente, sans les supprimés. */
function withOutbox(data: ShoppingData, outbox: readonly OutboxOp[]): ShoppingData {
  if (!outbox.some((op) => op.table === ITEMS)) return data
  return { ...data, items: overlay(data.items, outbox, ITEMS).filter((i) => !i.deleted_at) }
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
      items: data.items.map((i) => (ids.has(i.id) ? { ...i, ...patch } : i)),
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

      addEntries(listId, entries) {
        const data = current()
        const inList = data.items.filter((i) => i.checklist_id === listId)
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

        const changed = [
          ...restore.map(({ item, priority }) => ({ id: item.id, patch: { ...checkedPatch(false), priority } })),
          ...raise.map(({ item, priority }) => ({ id: item.id, patch: { priority } })),
        ]
        const byId = new Map(changed.map((c) => [c.id, c.patch]))
        const inserts: TablesInsert<'checklist_item'>[] = rows.map((r) => ({
          id: r.id,
          household_id: r.household_id,
          checklist_id: r.checklist_id,
          label: r.label,
          quantity: r.quantity,
          category_id: r.category_id,
          priority: r.priority,
          sort_order: r.sort_order,
        }))
        write(
          (d) => ({ ...d, items: [...d.items.map((i) => (byId.has(i.id) ? { ...i, ...byId.get(i.id) } : i)), ...rows] }),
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
            ...inserts.map<OutboxOp>((row) => ({
              id: uuidv7(),
              kind: 'insert',
              table: ITEMS,
              rowId: row.id!,
              row: { ...row, note: null, checked: false },
              queuedAt: now(),
            })),
            ...changed.map((c) => op(c.id, c.patch)),
          ],
        )
        return result
      },

      toggle(item) {
        const checked = !item.checked
        // Coché, l'article redevient Normal ; décoché, il reprend l'importance qu'on lui passe
        // (celle d'avant la coche quand c'est « Annuler »).
        const priority = checked ? 0 : asPriority(item.priority)
        const patch = { ...checkedPatch(checked), priority }
        write(
          (d) => mapItems(d, new Set([item.id]), patch),
          () => writes.updateItems(client, [item.id], { checked, priority }),
          `« ${item.label} » n’a pas été ${checked ? 'coché' : 'décoché'}. Réessaie.`,
          // En file, on garde qui et quand pour l'affichage ; le serveur les repose de toute façon.
          [op(item.id, patch)],
        )
      },

      updateItem(item, patch) {
        write(
          (d) => mapItems(d, new Set([item.id]), patch),
          async () => {
            await writes.updateItems(client, [item.id], patch)
            // Le rayon choisi devient celui que le catalogue proposera la prochaine fois.
            if (patch.category_id !== undefined && patch.category_id !== item.category_id && item.catalog_item_id) {
              await writes.updateCatalog(client, item.catalog_item_id, { default_category_id: patch.category_id })
              void queryClient.invalidateQueries({ queryKey: catalogKey(household.id) })
            }
          },
          'La modification n’a pas été enregistrée. Réessaie.',
          [op(item.id, patch)],
        )
      },

      removeItem(item) {
        const deleted_at = now()
        write(
          (d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }),
          () => writes.updateItems(client, [item.id], { deleted_at }),
          `« ${item.label} » n’a pas été supprimé. Réessaie.`,
          [op(item.id, { deleted_at })],
        )
      },

      restoreItems(items) {
        if (items.length === 0) return
        const ids = items.map((i) => i.id)
        const known = new Set(ids)
        write(
          (d) => ({ ...d, items: [...d.items.filter((i) => !known.has(i.id)), ...items.map((i) => ({ ...i, deleted_at: null }))] }),
          () => writes.updateItems(client, ids, { deleted_at: null }),
          items.length > 1 ? 'Les articles ne sont pas revenus. Réessaie.' : `« ${items[0].label} » n’est pas revenu. Réessaie.`,
          ids.map((id) => op(id, { deleted_at: null })),
        )
      },

      clearChecked(listId) {
        write(
          (d) => ({ ...d, items: d.items.filter((i) => !(i.checklist_id === listId && i.checked)) }),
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
