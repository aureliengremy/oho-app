import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Copy, ListChecks } from 'lucide-react'
import { GroupRow } from '@/core/checklist/GroupRow'
import { ItemRow } from '@/core/checklist/ItemRow'
import { asPriority, byPriority } from '@/core/checklist/priority'
import { PriorityPicker, UrgentBlock } from '@/core/checklist/PriorityControls'
import { SubListFields, type SubListChoice } from '@/core/checklist/SubListFields'
import { childrenOf, topLevel } from '@/core/checklist/tree'
import { Toast } from '@/core/ui/Toast'
import { Button } from '@/core/ui/Button'
import { Field } from '@/core/ui/Field'
import { Sheet } from '@/core/ui/Sheet'
import { AddBar } from '@/core/ui/AddBar'
import { progress, type PrepItem, type Trip, type TripsData } from '../model'
import { useTrips } from '../useTrips'

/** Onglet Checklist : la préparation du voyage, même mécanique que les courses (M8 : une par voyage). */
export function PrepTab({ trip, data }: { trip: Trip; data: TripsData }) {
  const { createPrepList, addPrepItems, togglePrepItem, restorePrepChecks, copyPrep } = useTrips()
  const [editing, setEditing] = useState<PrepItem | null>(null)
  const [announce, setAnnounce] = useState('')
  // « Annuler » après avoir coché toute une sous-liste d'un coup (même barre que dans les Courses).
  const [toast, setToast] = useState<{ id: number; message: string; undo: () => void } | null>(null)
  const toastSeq = useRef(0)
  const closeToast = useCallback(() => setToast(null), [])
  const [choosing, setChoosing] = useState(false)
  const list = data.prepLists.find((l) => l.trip_id === trip.id)
  const items = list ? data.prepItems.filter((i) => i.checklist_id === list.id) : []
  const sources = reusable(trip, data)
  const reuse =
    items.length === 0 && sources.length > 0 ? (
      <>
        <Button variant={list ? 'primary' : 'secondary'} onClick={() => setChoosing(true)}>
          <Copy size={18} aria-hidden="true" />
          Reprendre celle d’un autre projet
        </Button>
        <Sheet open={choosing} onClose={() => setChoosing(false)} title="Reprendre une checklist" eyebrow="Préparation">
          <p className="text-ink-2">Les éléments sont copiés décochés ; le projet d’origine ne change pas.</p>
          <ul className="divide-y divide-rule border-y border-rule">
            {sources.map(({ trip: from, listId, count }) => (
              <li key={listId}>
                <button
                  type="button"
                  onClick={() => {
                    const n = copyPrep(trip, listId)
                    setChoosing(false)
                    setAnnounce(`${n} élément${n > 1 ? 's' : ''} repris de ${from.title}`)
                  }}
                  className="flex min-h-14 w-full items-center gap-3 text-left hover:bg-surface-2"
                >
                  <span className="text-2xl" aria-hidden="true">
                    {from.cover_emoji ?? '🧳'}
                  </span>
                  <span className="flex flex-1 flex-col">
                    <span className="font-semibold text-ink">{from.title}</span>
                    <span className="text-sm text-ink-3">
                      {count} élément{count > 1 ? 's' : ''}
                      {from.start_date ? ` · ${new Date(`${from.start_date}T12:00:00`).toLocaleDateString('fr-CA', { month: 'long', year: 'numeric' })}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      </>
    ) : null

  if (!list) {
    return (
      <div className="flex flex-col items-center gap-3 px-8 py-8 text-center">
        <ListChecks size={22} aria-hidden="true" className="text-ink-3" />
        <p className="text-ink-2">Passeports, adaptateur, réserver le chat-sitter : tout ce qu’il faut avant de partir.</p>
        <Button onClick={() => createPrepList(trip)}>Créer la checklist</Button>
        {reuse}
        <p role="status" aria-live="polite" className="sr-only">
          {announce}
        </p>
      </div>
    )
  }

  // Urgent dans un bloc en tête, Important en tête du reste, les faits en bas (lot 19).
  const top = topLevel(items)
  const urgent = top.filter((i) => !i.checked && asPriority(i.priority) === 2)
  const sorted = [...byPriority(top.filter((i) => !i.checked && asPriority(i.priority) < 2)), ...top.filter((i) => i.checked)]
  const toggleGroup = (group: PrepItem) => {
    const previous = togglePrepItem(group)
    if (previous.length === 0) return
    const message = group.checked ? `${group.label} décochée` : `${group.label} : tout est prêt`
    setAnnounce(message)
    setToast({
      id: ++toastSeq.current,
      message,
      undo: () => {
        restorePrepChecks(previous)
        setAnnounce(`${group.label} remise comme avant`)
      },
    })
  }
  const { done, total, percent } = progress(items)
  const row = (item: PrepItem, inBlock = false) =>
    item.is_group ? (
      <GroupRow
        key={item.id}
        group={item}
        items={childrenOf(items, item.id)}
        onToggleGroup={() => toggleGroup(item)}
        onToggle={(child) => togglePrepItem(child)}
        onEdit={setEditing}
        onAdd={(text) => {
          const n = addPrepItems(list.id, text, item.id)
          setAnnounce(n === 0 ? `Déjà dans ${item.label}` : `${n} élément${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} dans ${item.label}`)
        }}
      />
    ) : (
      <ItemRow key={item.id} item={item} hidePriority={inBlock} onToggle={() => togglePrepItem(item)} onEdit={() => setEditing(item)} />
    )

  return (
    <div className="flex flex-col">
      {total > 0 ? (
        <div className="flex flex-col gap-2 px-5 pt-2 pb-1">
          <div className="flex items-baseline justify-between">
            <p className="font-semibold text-ink">Prêt à {percent} %</p>
            <p className="font-mono text-sm text-ink-3 tabular-nums">
              {done} / {total}
            </p>
          </div>
          <div
            role="progressbar"
            aria-label="Préparation"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-pill bg-surface-2"
          >
            <div className="h-full rounded-pill bg-accent" style={{ width: `${percent}%` }} />
          </div>
        </div>
      ) : null}
      <AddBar
        label="Ajouter à la checklist"
        placeholder="Ajouter : passeports, adaptateur…"
        onAdd={(text) => {
          const n = addPrepItems(list.id, text)
          setAnnounce(n === 0 ? 'Déjà dans la checklist' : n === 1 ? '1 élément ajouté' : `${n} éléments ajoutés`)
        }}
      />
      {reuse ? <div className="flex flex-col px-5 py-3">{reuse}</div> : null}
      {urgent.length > 0 ? (
        <UrgentBlock title="Urgent" count={urgent.length}>
          {urgent.map((item) => row(item, true))}
        </UrgentBlock>
      ) : null}
      <ul aria-label="Checklist de préparation">
        {sorted.map((item) => row(item))}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing?.label ?? ''} eyebrow="Préparation">
        {editing ? (
          <PrepItemForm
            key={editing.id}
            item={editing}
            childCount={childrenOf(items, editing.id).length}
            onDone={(message) => {
              setEditing(null)
              if (message) setAnnounce(message)
            }}
          />
        ) : null}
      </Sheet>
      {toast ? <Toast key={toast.id} message={toast.message} actionLabel="Annuler" onAction={toast.undo} onDone={closeToast} /> : null}
    </div>
  )
}

function PrepItemForm({ item, childCount, onDone }: { item: PrepItem; childCount: number; onDone: (message?: string) => void }) {
  const { updatePrepItem, removePrepItem } = useTrips()
  const [label, setLabel] = useState(item.label)
  const [quantity, setQuantity] = useState(item.quantity ?? '')
  const [note, setNote] = useState(item.note ?? '')
  const [sub, setSub] = useState<SubListChoice>({ on: item.is_group, text: '', keep: true })
  const [priority, setPriority] = useState(asPriority(item.priority))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!label.trim()) return
    const n = updatePrepItem(
      item,
      { label: label.trim(), quantity: sub.on ? null : quantity.trim() || null, note: note.trim() || null, priority },
      item.parent_id ? undefined : sub,
    )
    onDone(n > 0 ? `${n} élément${n > 1 ? 's' : ''} dans ${label.trim()}` : undefined)
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Nom" value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={120} />
      {sub.on ? (
        <Field label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantité" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="2" />
          <Field label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      )}
      <PriorityPicker value={priority} onChange={setPriority} />
      <SubListFields label={label} childCount={childCount} canBeGroup={!item.parent_id} value={sub} onChange={setSub} />
      <div className="flex flex-col gap-2">
        <Button type="submit">
          {sub.on && childCount === 0 && sub.text.trim() ? 'Enregistrer avec ses éléments' : 'Enregistrer'}
        </Button>
        <Button
          variant="ghost"
          className="text-bad hover:bg-bad-tint"
          onClick={() => {
            removePrepItem(item)
            onDone(childCount > 0 ? `${item.label} et ses ${childCount} éléments supprimés` : `« ${item.label} » supprimé`)
          }}
        >
          {childCount > 0 ? `Supprimer avec ses ${childCount} éléments` : 'Supprimer'}
        </Button>
      </div>
    </form>
  )
}

/** Les autres voyages dont la checklist n'est pas vide, du plus récent au plus ancien. */
function reusable(trip: Trip, data: TripsData) {
  return data.prepLists
    .filter((l) => l.trip_id && l.trip_id !== trip.id)
    .map((l) => ({
      trip: data.trips.find((t) => t.id === l.trip_id),
      listId: l.id,
      count: data.prepItems.filter((i) => i.checklist_id === l.id && !i.is_group).length,
    }))
    .filter((s): s is { trip: Trip; listId: string; count: number } => !!s.trip && s.count > 0)
    .sort((a, b) => (b.trip.start_date ?? b.trip.created_at).localeCompare(a.trip.start_date ?? a.trip.created_at))
}
