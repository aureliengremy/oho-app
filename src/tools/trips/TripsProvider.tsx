import { useMemo, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '@/core/client'
import { parseQuickAdd } from '@/core/checklist/parse'
import { childrenOf, syncGroups, withChildren } from '@/core/checklist/tree'
import { useHousehold } from '@/core/household/useHousehold'
import { asPriority, splitPriority } from '@/core/checklist/priority'
import { uuidv7 } from '@/core/lib/uuid'
import { isSettled, useLiveQuery } from '@/core/sync/useSync'
import { useOptimisticWrites } from '@/core/sync/useOptimisticWrites'
import { nextSortOrder, type Booking, type BudgetLine, type PrepItem, type Trip, type TripIdea, type TripsData } from './model'
import { BUCKET, fetchTrips, TRIP_TABLES, tripsKey, writes } from './queries'
import type { PrepItemFields } from './useTrips'
import { MAX_ATTACHMENT, TripsContext, type TripsValue } from './useTrips'

const now = () => new Date().toISOString()

const stamps = (myId: string | null) => {
  const stamp = now()
  return { created_at: stamp, updated_at: stamp, created_by: myId, updated_by: myId, deleted_at: null }
}

/** Données et écritures de l'outil Voyages, optimistes comme les Courses (voir `useOptimisticWrites`). */
export function TripsProvider({ children }: { children: ReactNode }) {
  const client = useClient()
  const queryClient = useQueryClient()
  const { household, me } = useHousehold()
  const myId = me?.profile.id ?? null
  const key = tripsKey(household.id)
  const query = useLiveQuery({ tables: TRIP_TABLES, queryKey: key, queryFn: () => fetchTrips(client, household.id) })
  const { write, error, dismissError } = useOptimisticWrites<TripsData>(key)

  const value = useMemo<TripsValue>(() => {
    const current = () => queryClient.getQueryData<TripsData>(key)
    const replace = <R extends { id: string }>(list: R[], id: string, patch: Partial<R>) =>
      list.map((r) => (r.id === id ? { ...r, ...patch } : r))
    const without = <R extends { id: string }>(list: R[], id: string) => list.filter((r) => r.id !== id)
    const insertRow = (i: PrepItem) => ({
      id: i.id,
      household_id: i.household_id,
      checklist_id: i.checklist_id,
      parent_id: i.parent_id,
      is_group: i.is_group,
      label: i.label,
      quantity: i.quantity,
      note: i.note,
      priority: i.priority,
      sort_order: i.sort_order,
    })
    const blank = (
      listId: string,
      parentId: string | null,
      fields: Pick<PrepItem, 'label' | 'quantity' | 'note' | 'sort_order'> & Partial<Pick<PrepItem, 'priority'>>,
    ): PrepItem => ({
      id: uuidv7(),
      household_id: household.id,
      checklist_id: listId,
      parent_id: parentId,
      is_group: false,
      category_id: null,
      catalog_item_id: null,
      checked: false,
      checked_by: null,
      checked_at: null,
      priority: 0,
      ...fields,
      ...stamps(myId),
    })
    /** Les lignes d'une saisie (« chargeurs, pyjama »), sans ce qui est déjà au même niveau. */
    const prepRows = (listId: string, input: string, parentId: string | null): PrepItem[] => {
      const siblings = current()?.prepItems.filter((i) => i.checklist_id === listId && (i.parent_id ?? null) === parentId) ?? []
      const known = new Set(siblings.map((i) => i.label.trim().toLowerCase()))
      let order = nextSortOrder(siblings)
      return parseQuickAdd(input)
        .filter((e) => !known.has(e.label.trim().toLowerCase()))
        .map((e) => blank(listId, parentId, { label: e.label, quantity: e.quantity, note: null, priority: e.priority, sort_order: order++ }))
    }
    const checks = (checked: boolean): Partial<PrepItem> => ({
      checked,
      checked_by: checked ? myId : null,
      checked_at: checked ? now() : null,
    })

    return {
      data: query.data,
      updatedAt: query.dataUpdatedAt,
      isPending: query.isPending,
      settled: isSettled(query),
      isError: query.isError,
      refetch: () => void query.refetch(),
      error,
      dismissError,

      createTrip(fields) {
        const trip: Trip = {
          id: uuidv7(),
          household_id: household.id,
          title: fields.title,
          destination: fields.destination ?? null,
          start_date: fields.start_date ?? null,
          end_date: fields.end_date ?? null,
          status: fields.status ?? 'idea',
          cover_emoji: fields.cover_emoji ?? null,
          notes: fields.notes ?? null,
          archived_at: null,
          ...stamps(myId),
        }
        write(
          (d) => ({ ...d, trips: [...d.trips, trip] }),
          () => writes.insert(client, 'trip', { id: trip.id, household_id: household.id, ...fields }),
          'Le projet n’a pas été créé. Réessaie.',
        )
        return trip.id
      },

      updateTrip(trip, patch) {
        write(
          (d) => ({ ...d, trips: replace(d.trips, trip.id, patch as Partial<Trip>) }),
          () => writes.update(client, 'trip', trip.id, patch),
          'Le projet n’a pas été modifié. Réessaie.',
        )
      },

      removeTrip(trip) {
        write(
          (d) => ({ ...d, trips: without(d.trips, trip.id) }),
          () => writes.update(client, 'trip', trip.id, { deleted_at: now() }),
          'Le projet n’a pas été supprimé. Réessaie.',
        )
      },

      addIdea(tripId, input) {
        // « Onsen !! » : l'idée arrive en Urgent, comme dans les Courses (lot 19).
        const { text, priority } = splitPriority(input.trim())
        const title = text.trim() || input.trim()
        const ideas = current()?.ideas.filter((i) => i.trip_id === tripId) ?? []
        const idea: TripIdea = {
          id: uuidv7(),
          household_id: household.id,
          trip_id: tripId,
          title,
          url: null,
          note: null,
          done: false,
          planned_date: null,
          priority,
          sort_order: nextSortOrder(ideas),
          ...stamps(myId),
        }
        write(
          (d) => ({ ...d, ideas: [...d.ideas, idea] }),
          () =>
            writes.insert(client, 'trip_activity', {
              id: idea.id,
              household_id: household.id,
              trip_id: tripId,
              title,
              priority,
              sort_order: idea.sort_order,
            }),
          'L’idée n’a pas été ajoutée. Réessaie.',
        )
      },

      updateIdea(idea, input) {
        // Faite, l'idée redevient Normale.
        const patch = input.done ? { ...input, priority: 0 } : input
        write(
          (d) => ({ ...d, ideas: replace(d.ideas, idea.id, patch as Partial<TripIdea>) }),
          () => writes.update(client, 'trip_activity', idea.id, patch),
          'L’idée n’a pas été modifiée. Réessaie.',
        )
      },

      removeIdea(idea) {
        write(
          (d) => ({ ...d, ideas: without(d.ideas, idea.id) }),
          () => writes.update(client, 'trip_activity', idea.id, { deleted_at: now() }),
          'L’idée n’a pas été supprimée. Réessaie.',
        )
      },

      createPrepList(trip) {
        const list = {
          id: uuidv7(),
          household_id: household.id,
          kind: 'trip_prep' as const,
          name: 'Préparation',
          is_default: false,
          sort_order: 1,
          trip_id: trip.id,
          archived_at: null,
          ...stamps(myId),
        }
        write(
          (d) => ({ ...d, prepLists: [...d.prepLists, list] }),
          () =>
            writes.insert(client, 'checklist', {
              id: list.id,
              household_id: household.id,
              kind: 'trip_prep',
              name: list.name,
              trip_id: trip.id,
              sort_order: 1,
            }),
          'La checklist n’a pas été créée. Réessaie.',
        )
      },

      addPrepItems(listId, input, parentId = null) {
        const items = prepRows(listId, input, parentId)
        if (items.length === 0) return 0
        write(
          (d) => ({ ...d, prepItems: syncGroups([...d.prepItems, ...items]) }),
          () => writes.insert(client, 'checklist_item', items.map(insertRow) as never),
          items.length > 1 ? 'Les éléments n’ont pas été ajoutés. Réessaie.' : 'L’élément n’a pas été ajouté. Réessaie.',
        )
        return items.length
      },

      copyPrep(trip, fromListId) {
        const data = current()
        const existing = data?.prepLists.find((l) => l.trip_id === trip.id)
        const list = existing ?? {
          id: uuidv7(),
          household_id: household.id,
          kind: 'trip_prep' as const,
          name: 'Préparation',
          is_default: false,
          sort_order: 1,
          trip_id: trip.id,
          archived_at: null,
          ...stamps(myId),
        }
        const inList = data?.prepItems.filter((i) => i.checklist_id === list.id && !i.parent_id) ?? []
        // Même mot, sans tenir compte des majuscules ni des accents.
        const key = (label: string) => label.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
        const known = new Set(inList.map((i) => key(i.label)))
        let order = nextSortOrder(inList)
        const all = (data?.prepItems ?? []).filter((i) => i.checklist_id === fromListId)
        const source = all.filter((i) => !i.parent_id).sort((a, b) => a.sort_order - b.sort_order)
        const items: PrepItem[] = []
        const kids: PrepItem[] = []
        for (const from of source) {
          if (known.has(key(from.label))) continue
          known.add(key(from.label))
          const copy = { ...blank(list.id, null, { label: from.label, quantity: from.quantity, note: from.note, sort_order: order++ }), is_group: from.is_group }
          items.push(copy)
          // Une sous-liste vient avec ses éléments, décochés eux aussi.
          for (const child of childrenOf(all, from.id))
            kids.push(blank(list.id, copy.id, { label: child.label, quantity: child.quantity, note: child.note, sort_order: child.sort_order }))
        }
        if (items.length === 0) return 0
        write(
          (d) => ({ ...d, prepLists: existing ? d.prepLists : [...d.prepLists, list], prepItems: syncGroups([...d.prepItems, ...items, ...kids]) }),
          async () => {
            if (!existing)
              await writes.insert(client, 'checklist', { id: list.id, household_id: household.id, kind: 'trip_prep', name: list.name, trip_id: trip.id, sort_order: 1 })
            await writes.insert(client, 'checklist_item', items.map(insertRow) as never)
            // Les groupes d'abord : la base vérifie qu'un élément vise un groupe qui existe.
            if (kids.length > 0) await writes.insert(client, 'checklist_item', kids.map(insertRow) as never)
          },
          'La checklist n’a pas été reprise. Réessaie.',
        )
        return items.length + kids.length
      },

      togglePrepItem(item) {
        const all = current()?.prepItems ?? []
        const kids = item.is_group ? childrenOf(all, item.id) : []
        // Un groupe qui a des éléments se coche par eux : l'anneau coche tout ce qui reste,
        // ou décoche tout quand c'est fini. La base recoche le groupe d'elle-même.
        const checked = !item.checked
        const targets = kids.length > 0 ? kids.filter((k) => k.checked !== checked) : [item]
        if (targets.length === 0) return []
        const ids = new Set(targets.map((t) => t.id))
        // Coché, l'élément redevient Normal (lot 19) ; « Annuler » lui rend son importance.
        const patch = checked ? { ...checks(true), priority: 0 } : checks(false)
        write(
          (d) => ({ ...d, prepItems: syncGroups(d.prepItems.map((i) => (ids.has(i.id) ? { ...i, ...patch } : i))) }),
          () => writes.updateMany(client, 'checklist_item', [...ids], checked ? { checked, priority: 0 } : { checked }),
          `« ${item.label} » n’a pas été ${checked ? 'coché' : 'décoché'}. Réessaie.`,
        )
        return targets
      },

      restorePrepChecks(previous) {
        for (const checked of [true, false]) {
          const rows = previous.filter((p) => !!p.checked === checked)
          if (rows.length === 0) continue
          const byId = new Map(rows.map((r) => [r.id, r]))
          write(
            (d) => ({
              ...d,
              prepItems: syncGroups(
                d.prepItems.map((i) => {
                  const p = byId.get(i.id)
                  return p ? { ...i, checked: p.checked, checked_by: p.checked_by, checked_at: p.checked_at, priority: asPriority(p.priority) } : i
                }),
              ),
            }),
            async () => {
              // Une écriture par importance : chacun retrouve la sienne.
              const byPriority = new Map<number, string[]>()
              for (const r of rows) byPriority.set(asPriority(r.priority), [...(byPriority.get(asPriority(r.priority)) ?? []), r.id])
              for (const [priority, ids] of byPriority) await writes.updateMany(client, 'checklist_item', ids, { checked, priority })
            },
            'Le geste n’a pas été annulé. Réessaie.',
          )
        }
      },

      updatePrepItem(item, patch, sub) {
        const all = current()?.prepItems ?? []
        const kids = childrenOf(all, item.id)
        const becomesGroup = sub?.on === true && !item.is_group && !item.parent_id
        const endsGroup = sub?.on === false && item.is_group
        const fields: PrepItemFields & { is_group?: boolean } = { ...patch }
        if (becomesGroup) Object.assign(fields, { is_group: true, quantity: null })
        if (endsGroup) fields.is_group = false
        const added = sub?.on && (becomesGroup || kids.length === 0) && sub.text.trim() ? prepRows(item.checklist_id, sub.text, item.id) : []
        const dropped = endsGroup && !sub?.keep ? kids : []
        const kept = endsGroup && sub?.keep ? kids : []
        const top = all.filter((i) => i.checklist_id === item.checklist_id && !i.parent_id)
        let order = nextSortOrder(top)
        const keptOrder = new Map(kept.map((k) => [k.id, order++]))
        const droppedIds = new Set(dropped.map((k) => k.id))
        write(
          (d) => ({
            ...d,
            prepItems: syncGroups([
              ...d.prepItems
                .filter((i) => !droppedIds.has(i.id))
                .map((i) =>
                  i.id === item.id
                    ? { ...i, ...(fields as Partial<PrepItem>) }
                    : keptOrder.has(i.id)
                      ? { ...i, parent_id: null, sort_order: keptOrder.get(i.id)! }
                      : i,
                ),
              ...added,
            ]),
          }),
          async () => {
            // Dans l'ordre que la base accepte : le groupe existe avant ses éléments, et il se
            // vide avant de redevenir un élément simple.
            for (const k of kept) await writes.update(client, 'checklist_item', k.id, { parent_id: null, sort_order: keptOrder.get(k.id)! })
            if (dropped.length > 0) await writes.updateMany(client, 'checklist_item', [...droppedIds], { deleted_at: now() })
            await writes.update(client, 'checklist_item', item.id, fields)
            if (added.length > 0) await writes.insert(client, 'checklist_item', added.map(insertRow) as never)
          },
          'La modification n’a pas été enregistrée. Réessaie.',
        )
        return added.length
      },

      removePrepItem(item) {
        const gone = new Set(withChildren(current()?.prepItems ?? [], item).map((i) => i.id))
        write(
          (d) => ({ ...d, prepItems: syncGroups(d.prepItems.filter((i) => !gone.has(i.id))) }),
          // La base fait suivre les éléments d'un groupe supprimé.
          () => writes.update(client, 'checklist_item', item.id, { deleted_at: now() }),
          `« ${item.label} » n’a pas été supprimé. Réessaie.`,
        )
      },

      saveBooking(tripId, fields, existing) {
        if (existing) {
          write(
            (d) => ({ ...d, bookings: replace(d.bookings, existing.id, fields as Partial<Booking>) }),
            () => writes.update(client, 'booking', existing.id, fields),
            'La réservation n’a pas été modifiée. Réessaie.',
          )
          return existing.id
        }
        const booking: Booking = {
          id: uuidv7(),
          household_id: household.id,
          trip_id: tripId,
          kind: fields.kind,
          title: fields.title,
          starts_at: fields.starts_at ?? null,
          ends_at: fields.ends_at ?? null,
          tz: fields.tz ?? null,
          reference: fields.reference ?? null,
          url: fields.url ?? null,
          note: fields.note ?? null,
          amount: fields.amount ?? null,
          currency: fields.currency ?? null,
          ...stamps(myId),
        }
        write(
          (d) => ({ ...d, bookings: [...d.bookings, booking] }),
          () => writes.insert(client, 'booking', { id: booking.id, household_id: household.id, trip_id: tripId, ...fields }),
          'La réservation n’a pas été ajoutée. Réessaie.',
        )
        return booking.id
      },

      removeBooking(booking) {
        write(
          (d) => ({
            ...d,
            bookings: without(d.bookings, booking.id),
            attachments: d.attachments.filter((a) => a.entity_id !== booking.id),
          }),
          () => writes.update(client, 'booking', booking.id, { deleted_at: now() }),
          'La réservation n’a pas été supprimée. Réessaie.',
        )
      },

      saveBudgetLine(tripId, fields, existing) {
        if (existing) {
          write(
            (d) => ({ ...d, budget: replace(d.budget, existing.id, fields as Partial<BudgetLine>) }),
            () => writes.update(client, 'trip_budget_line', existing.id, fields),
            'Le poste de budget n’a pas été modifié. Réessaie.',
          )
          return
        }
        const lines = current()?.budget.filter((b) => b.trip_id === tripId) ?? []
        const line: BudgetLine = {
          id: uuidv7(),
          household_id: household.id,
          trip_id: tripId,
          category: fields.category,
          planned_amount: fields.planned_amount ?? null,
          currency: fields.currency,
          sort_order: nextSortOrder(lines),
          ...stamps(myId),
        }
        write(
          (d) => ({ ...d, budget: [...d.budget, line] }),
          () =>
            writes.insert(client, 'trip_budget_line', {
              id: line.id,
              household_id: household.id,
              trip_id: tripId,
              sort_order: line.sort_order,
              ...fields,
            }),
          'Le poste de budget n’a pas été ajouté. Ce poste existe peut-être déjà.',
        )
      },

      removeBudgetLine(line) {
        write(
          (d) => ({ ...d, budget: without(d.budget, line.id) }),
          () => writes.update(client, 'trip_budget_line', line.id, { deleted_at: now() }),
          'Le poste de budget n’a pas été supprimé. Réessaie.',
        )
      },

      async attach(booking, file) {
        if (file.size > MAX_ATTACHMENT) throw new Error('Ce fichier dépasse 20 Mo.')
        const id = uuidv7()
        const path = `${household.id}/booking/${booking.id}/${id}`
        const upload = await client.storage.from(BUCKET).upload(path, file, { contentType: file.type || 'application/octet-stream' })
        if (upload.error) throw new Error('Le fichier n’a pas été envoyé. Vérifie la connexion puis réessaie.')
        const row = await client.from('attachment').insert({
          id,
          household_id: household.id,
          entity_type: 'booking',
          entity_id: booking.id,
          storage_path: path,
          file_name: file.name.slice(0, 200) || 'fichier',
          mime_type: (file.type || 'application/octet-stream').slice(0, 120),
          size_bytes: file.size,
        })
        if (row.error) {
          // Sans sa ligne, le fichier serait introuvable : on le retire du bucket.
          await client.storage.from(BUCKET).remove([path])
          throw new Error('La pièce jointe n’a pas été enregistrée. Réessaie.')
        }
        await queryClient.invalidateQueries({ queryKey: key })
      },

      removeAttachment(attachment) {
        write(
          (d) => ({ ...d, attachments: without(d.attachments, attachment.id) }),
          () => writes.update(client, 'attachment', attachment.id, { deleted_at: now() }),
          'La pièce jointe n’a pas été retirée. Réessaie.',
        )
      },

      async signedUrl(attachment) {
        const { data, error } = await client.storage.from(BUCKET).createSignedUrl(attachment.storage_path, 60)
        if (error || !data) throw new Error('La pièce jointe ne s’ouvre pas. Vérifie la connexion puis réessaie.')
        return data.signedUrl
      },
    }
    // key est dérivée de household.id ; query change quand ses données changent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, queryClient, household.id, myId, query.data, query.dataUpdatedAt, query.isPending, query.isError, query.isFetchedAfterMount, query.fetchStatus, error, dismissError, write])

  return <TripsContext.Provider value={value}>{children}</TripsContext.Provider>
}
