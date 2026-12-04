import { cn } from '../lib/cn'
import { initials } from './initials'

/** Contour et fond doux de la couleur de la personne (océan, sable). */
const slotColor = {
  a: 'border-person-a bg-person-a/20',
  b: 'border-person-b bg-person-b/20',
  other: 'border-ink-4 bg-surface',
} as const

/**
 * Avatar en pastille douce de la couleur de la personne (décision D2) : son emoji s'il en a choisi un
 * dans les Réglages, sinon ses initiales.
 */
export function Avatar({
  name,
  chosenInitials,
  emoji,
  slot,
  size = 'sm',
  className,
}: {
  name: string
  chosenInitials?: string | null
  emoji?: string | null
  slot: 'a' | 'b' | 'other'
  size?: 'sm' | 'lg'
  className?: string
}) {
  return (
    <span
      title={name}
      className={cn(
        'inline-flex flex-none items-center justify-center rounded-full border-[1.5px] font-bold text-ink',
        size === 'sm' ? 'size-7 text-[10.5px]' : 'size-10 text-sm',
        slotColor[slot],
        className,
      )}
    >
      {emoji ? (
        <span role="img" aria-label={name} className="text-[1.55em] leading-none">
          {emoji}
        </span>
      ) : (
        initials(name, chosenInitials)
      )}
    </span>
  )
}
