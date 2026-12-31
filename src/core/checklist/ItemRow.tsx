import { haptic } from '../lib/haptics'
import { Check } from 'lucide-react'
import { useHousehold } from '@/core/household/useHousehold'
import { cn } from '@/core/lib/cn'
import { Avatar } from '@/core/ui/Avatar'
import type { Tables } from '@/core/db/database.types'
import { formatQuantity } from './parse'
import { PriorityPill } from './PriorityControls'

/**
 * Une ligne de checklist (Courses, préparation de voyage) de 52 px : case de 48 px, libellé et note,
 * quantité et avatar de qui l'a ajouté (ou « En attente »). Cochée, elle dit qui l'a prise (« par toi »)
 * et le mot se barre d'un trait qui court. Important et Urgent portent leur étiquette (lot 19), sauf
 * dans le bloc des urgents où le bloc le dit déjà.
 */
export function ItemRow({
  item,
  pending = false,
  onToggle,
  onEdit,
  context,
  hidePriority = false,
}: {
  item: Tables<'checklist_item'>
  /** Une écriture attend le réseau : « En attente » à la place des initiales. */
  pending?: boolean
  onToggle: () => void
  onEdit: () => void
  /** Sous le libellé, avant la note : le rayon d'un article montré dans le bloc des urgents. */
  context?: string | null
  /** Dans le bloc des urgents, l'étiquette serait redite. */
  hidePriority?: boolean
}) {
  const { me, memberById } = useHousehold()
  const author = memberById(item.created_by)
  const checker = item.checked ? memberById(item.checked_by) : undefined
  const checkedBy = checker ? (checker.profile.id === me?.profile.id ? 'par toi' : `par ${checker.profile.display_name}`) : null
  const quantity = formatQuantity(item.quantity)
  return (
    <li className="grid min-h-[52px] grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-x-1 pr-4">
      <button
        type="button"
        role="checkbox"
        aria-checked={item.checked}
        aria-label={item.label}
        onClick={() => {
          haptic(10)
          onToggle()
        }}
        className="group flex size-12 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-accent"
      >
        {/* La case rebondit et la coche se trace (la clé rejoue l'animation à chaque coche). */}
        <span
          key={item.checked ? 'on' : 'off'}
          className={cn(
            'flex size-6 items-center justify-center rounded-[8px] border-2 transition-colors duration-150',
            item.checked ? 'oho-pop border-accent-ink bg-accent-ink text-surface' : 'border-rule-strong bg-surface group-active:scale-90',
          )}
        >
          {item.checked ? <Check size={16} strokeWidth={3} aria-hidden="true" className="oho-draw" /> : null}
        </span>
      </button>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Modifier ${item.label}`}
        className="flex min-h-11 min-w-0 flex-col justify-center py-1 text-left"
      >
        <span
          data-on={item.checked}
          className={cn(
            'oho-strike max-w-full self-start text-[16.5px] leading-snug [overflow-wrap:anywhere]',
            item.checked ? 'text-ink-3' : 'text-ink',
          )}
        >
          {item.label}
        </span>
        {context || item.note ? <span className="text-sm text-ink-3">{[context, item.note].filter(Boolean).join(' · ')}</span> : null}
      </button>
      <div className="flex items-center gap-2.5">
        {checkedBy ? <span className="text-xs text-ink-3">{checkedBy}</span> : null}
        {!item.checked && !hidePriority ? <PriorityPill priority={item.priority} /> : null}
        {quantity ? <span className="font-mono text-[13px] text-ink-2 tabular-nums">{quantity}</span> : null}
        {pending ? (
          <span className="font-mono text-[12.5px] font-semibold tracking-[0.06em] text-warn uppercase">En attente</span>
        ) : author ? (
          <Avatar name={author.profile.display_name} chosenInitials={author.profile.initials} emoji={author.profile.avatar_emoji} slot={author.slot} />
        ) : null}
      </div>
    </li>
  )
}
