import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { formatCents } from '@/core/lib/money'
import { monthChange, monthLabel, shiftMonth, sumCents, inMonth, type Expense } from '../model'
import { useMonth } from '../useMonth'

/** ‹ décembre 2026 › avec le total du mois et la comparaison au mois d'avant. */
export function MonthPicker({ expenses, currency }: { expenses: readonly Expense[]; currency: string }) {
  const [, setParams] = useSearchParams()
  const [month, current] = useMonth()
  const total = sumCents(inMonth(expenses, month))
  const change = monthChange(expenses, month)
  const go = (delta: number) =>
    setParams(
      (p) => {
        const next = shiftMonth(month, delta)
        if (next === current) p.delete('mois')
        else p.set('mois', next)
        return p
      },
      { replace: true },
    )
  const arrow = 'flex size-11 flex-none items-center justify-center rounded-pill text-ink-2 hover:bg-surface-2 disabled:opacity-30'

  return (
    <div className="mx-5 mt-3 flex items-center gap-1 border-y border-rule py-1">
      <button type="button" onClick={() => go(-1)} aria-label={`Mois précédent, ${monthLabel(shiftMonth(month, -1))}`} className={arrow}>
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center" aria-live="polite">
        <p className="font-display text-lg font-semibold text-ink first-letter:uppercase">{monthLabel(month)}</p>
        <p className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink-2">
          <b className="font-mono font-semibold tabular-nums">{formatCents(total, currency)}</b>
          {change ? (
            <span
              className={
                change.percent > 0
                  ? 'rounded-pill bg-warn-tint px-2 text-xs font-semibold text-warn'
                  : 'rounded-pill bg-ok-tint px-2 text-xs font-semibold text-ok'
              }
            >
              {change.percent > 0 ? 'en hausse' : change.percent < 0 ? 'en baisse' : 'stable'} · {change.percent > 0 ? '+' : ''}
              {change.percent} % vs {monthLabel(change.previous, false)}
            </span>
          ) : null}
        </p>
      </div>
      <button type="button" onClick={() => go(1)} disabled={month >= current} aria-label={`Mois suivant, ${monthLabel(shiftMonth(month, 1))}`} className={arrow}>
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  )
}
