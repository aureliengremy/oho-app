import type { ReactNode } from 'react'
import { cn } from '@/core/lib/cn'
import { asPriority, priorityLabel, type Priority } from './priority'

/** L'étiquette « Important » (ambre) ou « Urgent » (rouge), toujours avec son mot ; rien pour Normal. */
export function PriorityPill({ priority, className }: { priority: number; className?: string }) {
  const p = asPriority(priority)
  if (p === 0) return null
  return (
    <span
      className={cn(
        'inline-flex h-[22px] flex-none items-center rounded-pill px-2 font-mono text-[11px] font-semibold tracking-[0.06em] uppercase',
        p === 2 ? 'bg-bad-tint text-bad' : 'bg-warn-tint text-warn',
        className,
      )}
    >
      {priorityLabel[p]}
    </span>
  )
}

const pickerHint: Record<Priority, string> = {
  0: 'Rangé à sa place, comme d’habitude.',
  1: 'Passe en tête, avec une étiquette.',
  2: 'Monte tout en haut, dans un bloc à part.',
}

/** Trois choix côte à côte dans une feuille de modification. */
export function PriorityPicker({
  value,
  onChange,
  urgentHint,
}: {
  value: Priority
  onChange: (value: Priority) => void
  /** Remplace l'aide d'Urgent (ex. « … et prévient Auriane »). */
  urgentHint?: string
}) {
  const hint = value === 2 && urgentHint ? urgentHint : pickerHint[value]
  return (
    <div className="flex flex-col gap-2">
      <p id="priority-label" className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
        Importance
      </p>
      <div role="radiogroup" aria-labelledby="priority-label" aria-describedby="priority-hint" className="grid grid-cols-3 gap-2">
        {([0, 1, 2] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={value === p}
            onClick={() => onChange(p)}
            className={cn(
              'min-h-11 rounded-md border text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-accent',
              value !== p && 'border-rule-strong bg-surface text-ink-2',
              value === p && p === 0 && 'border-accent-ink bg-accent-tint text-accent-ink',
              value === p && p === 1 && 'border-warn bg-warn-tint text-warn',
              value === p && p === 2 && 'border-bad bg-bad-tint text-bad',
            )}
          >
            {priorityLabel[p]}
          </button>
        ))}
      </div>
      <p id="priority-hint" className="text-sm text-ink-3">
        {hint}
      </p>
    </div>
  )
}

/** Le bloc des urgents, en haut d'une liste : fond rouge pâle, titre en capitales avec le compte. */
export function UrgentBlock({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section aria-label={title} className="mx-3 mt-2 mb-1 rounded-lg bg-bad-tint pb-1">
      <h2 className="flex items-center gap-2 px-4 pt-3 pb-1 font-mono text-xs font-bold tracking-[var(--ls-eyebrow)] uppercase text-bad">
        <span className="size-2 flex-none rounded-pill bg-bad motion-safe:animate-[oho-breathe_2s_ease-in-out_infinite]" aria-hidden="true" />
        {title} · {count}
      </h2>
      <ul>{children}</ul>
    </section>
  )
}
