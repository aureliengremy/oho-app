import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { cn } from '@/core/lib/cn'
import { AddBar } from '@/core/ui/AddBar'
import type { Tables } from '@/core/db/database.types'
import { ItemRow } from './ItemRow'
import { PriorityPill } from './PriorityControls'

type Item = Tables<'checklist_item'>

/** Anneau d'avancement d'un groupe pas fini : il se remplit à chaque élément coché. */
function Ring({ done, total }: { done: number; total: number }) {
  const c = 2 * Math.PI * 9
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" strokeWidth="2.5" className="stroke-rule-strong" />
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={`${total ? (c * done) / total : 0} ${c}`}
        transform="rotate(-90 12 12)"
        className="stroke-accent transition-[stroke-dasharray] duration-300"
      />
    </svg>
  )
}

/**
 * Une sous-liste (lot 18) : la ligne du groupe (« Valise », anneau, « 2 / 5 », flèche) et ses éléments
 * en dessous, en retrait. L'anneau coche tout ce qui reste (ou décoche tout quand c'est fini). Ouverte
 * tant qu'elle n'est pas finie, elle se replie quand le dernier élément est coché.
 */
export function GroupRow({
  group,
  items,
  pending,
  onToggleGroup,
  onToggle,
  onEdit,
  onAdd,
}: {
  group: Item
  /** Les éléments du groupe. */
  items: readonly Item[]
  pending?: ReadonlySet<string>
  onToggleGroup: () => void
  onToggle: (item: Item) => void
  onEdit: (item: Item) => void
  onAdd: (text: string) => void
}) {
  const total = items.length
  const done = items.filter((i) => i.checked).length
  const finished = group.checked
  const [open, setOpen] = useState(!finished)
  const [adding, setAdding] = useState(false)
  // Fini : la sous-liste se replie ; rouverte par un décochage : elle se déplie.
  const was = useRef(finished)
  useEffect(() => {
    if (was.current !== finished) setOpen(!finished)
    was.current = finished
  }, [finished])
  const listId = `sous-liste-${group.id}`
  const sorted = [...items.filter((i) => !i.checked), ...items.filter((i) => i.checked)]

  return (
    <li>
      <div className="grid min-h-[52px] grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-1 pr-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={finished ? true : done > 0 ? 'mixed' : false}
          aria-label={group.label}
          onClick={onToggleGroup}
          className="group flex size-12 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-accent"
        >
          {finished ? (
            <span key="on" className="oho-pop flex size-6 items-center justify-center rounded-[8px] border-2 border-accent-ink bg-accent-ink text-surface">
              <Check size={16} strokeWidth={3} aria-hidden="true" className="oho-draw" />
            </span>
          ) : (
            <span className="group-active:scale-90">
              <Ring done={done} total={total} />
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onEdit(group)}
          aria-label={`Modifier ${group.label}`}
          className="flex min-h-11 min-w-0 flex-col justify-center py-1 text-left"
        >
          <span
            data-on={finished}
            className={cn('oho-strike max-w-full self-start text-[16.5px] leading-snug [overflow-wrap:anywhere] font-semibold', finished ? 'text-ink-3' : 'text-ink')}
          >
            {group.label}
          </span>
          {finished && total > 0 ? (
            <span className="text-sm text-ink-3">
              {total} élément{total > 1 ? 's' : ''} · tout est prêt
            </span>
          ) : group.note ? (
            <span className="text-sm text-ink-3">{group.note}</span>
          ) : null}
        </button>
        <div className="flex items-center gap-1">
          {/* Une sous-liste urgente est déjà dans le bloc des urgents : seule l'étiquette Important se montre ici. */}
          {!group.checked && group.priority === 1 ? <PriorityPill priority={1} className="mr-1" /> : null}
          <span className="font-mono text-[13px] text-ink-2 tabular-nums" aria-label={`${done} sur ${total}`}>
            {done} / {total}
          </span>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={listId}
            aria-label={`${open ? 'Replier' : 'Déplier'} ${group.label}`}
            className="flex size-11 items-center justify-center rounded-pill text-ink-3 hover:bg-surface-2"
          >
            <ChevronDown size={20} aria-hidden="true" className={cn('transition-transform duration-200', !open && '-rotate-90')} />
          </button>
        </div>
      </div>
      {open ? (
        <div id={listId} className="ml-6 border-l-2 border-rule pl-1">
          <ul aria-label={`Dans ${group.label}`}>
            {sorted.map((item) => (
              <ItemRow key={item.id} item={item} pending={pending?.has(item.id)} onToggle={() => onToggle(item)} onEdit={() => onEdit(item)} />
            ))}
          </ul>
          {adding ? (
            <AddBar
              label={`Ajouter dans ${group.label}`}
              placeholder="T-shirts, chargeurs…"
              onAdd={onAdd}
              autoFocus
              onBlurEmpty={() => setAdding(false)}
              className="px-2"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex min-h-11 items-center gap-2 px-3 text-[15px] font-semibold text-accent-ink"
            >
              <Plus size={18} aria-hidden="true" />
              Ajouter dans {group.label}
            </button>
          )}
        </div>
      ) : null}
    </li>
  )
}
