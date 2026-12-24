import { Link } from 'react-router'
import { useHousehold } from '@/core/household/useHousehold'
import { categoryLabel, formatCents, splitMoney } from '@/core/lib/money'
import { Avatar } from '@/core/ui/Avatar'
import type { Book, Expense } from '../model'
import { CategoryIcon } from './CategoryIcon'

/** Une dépense : qui a payé, la catégorie, le montant saisi puis sa conversion en devise du carnet. */
export function ExpenseRow({ expense, book }: { expense: Expense; book: Book }) {
  const { memberById } = useHousehold()
  const payer = memberById(expense.paid_by)
  const name = payer?.profile.display_name ?? 'Ancien membre'
  const amount = formatCents(expense.amount_cents, expense.currency)
  const converted = expense.currency !== book.currency ? formatCents(expense.book_amount_cents ?? 0, book.currency) : null
  return (
    <li>
      <Link viewTransition
        to={`/depenses/${book.id}/depense/${expense.id}`}
        aria-label={`${expense.label}, ${amount}${converted ? ` (${converted})` : ''}, payé par ${name}`}
        className="flex min-h-16 items-center gap-3 py-2"
      >
        <CategoryIcon category={expense.category} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-semibold text-ink">{expense.label}</span>
          <span className="flex items-center gap-1.5 text-sm text-ink-2" aria-hidden="true">
            <Avatar name={name} chosenInitials={payer?.profile.initials} emoji={payer?.profile.avatar_emoji} slot={payer?.slot ?? 'other'} className="size-5 border text-[8px]" />
            {name} · {categoryLabel[expense.category]}
          </span>
        </span>
        <span className="flex min-w-21 flex-col items-end" aria-hidden="true">
          <Amount cents={expense.amount_cents} currency={expense.currency} className="font-semibold text-ink" />
          {converted ? <Amount cents={expense.book_amount_cents ?? 0} currency={book.currency} className="text-sm text-ink-3" /> : null}
        </span>
      </Link>
    </li>
  )
}

/** Montant en colonne : chiffres tabulaires, devise en retrait sur une largeur fixe, pour que les virgules tombent l'une sous l'autre. */
function Amount({ cents, currency, className }: { cents: number; currency: string; className?: string }) {
  const { number, symbol } = splitMoney(cents, currency)
  return (
    <span className={`flex items-baseline font-mono tabular-nums ${className ?? ''}`}>
      {number}
      <small className="inline-block w-[1.6em] pl-1 text-left text-[0.8em] font-normal text-ink-3">{symbol}</small>
    </span>
  )
}
