import { useId } from 'react'
import { cn } from '@/core/lib/cn'
import { TextAreaField } from '@/core/ui/Field'

/** Ce que la feuille de modification demande d'une sous-liste (lot 18). */
export interface SubListChoice {
  /** Le switch « Sous-liste ». */
  on: boolean
  /** Premiers éléments tapés ou collés en l'allumant. */
  text: string
  /** En l'éteignant alors qu'il y a des éléments : les garder dans la liste ou les supprimer. */
  keep: boolean
}

/**
 * Le switch « Sous-liste » de la feuille d'un élément : allumé, un champ reçoit les premiers éléments
 * (virgules ou lignes, comme l'ajout rapide) ; éteint alors que la sous-liste a des éléments, on demande
 * quoi en faire. Rien ne disparaît sans le dire.
 */
export function SubListFields({
  label,
  childCount,
  canBeGroup,
  value,
  onChange,
}: {
  label: string
  /** Éléments que contient déjà la sous-liste. */
  childCount: number
  /** Faux pour un élément qui est lui-même dans une sous-liste : un seul niveau. */
  canBeGroup: boolean
  value: SubListChoice
  onChange: (value: SubListChoice) => void
}) {
  const id = useId()
  if (!canBeGroup) return null
  const name = label.trim() || 'Cet élément'
  const plural = childCount > 1 ? 's' : ''
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-15 items-center gap-3 rounded-lg bg-surface-2 py-2 pr-3 pl-4">
        <span className="flex flex-1 flex-col">
          <span id={`${id}-l`} className="font-semibold text-ink">
            Sous-liste
          </span>
          <span id={`${id}-d`} className="text-sm text-ink-3">
            {value.on ? `${name} se cochera quand tout sera prêt` : `${name} contient d’autres éléments à cocher`}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={value.on}
          aria-labelledby={`${id}-l`}
          aria-describedby={`${id}-d`}
          onClick={() => onChange({ ...value, on: !value.on })}
          className="flex h-11 w-14 flex-none items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className={cn('relative h-7 w-12 rounded-pill transition-colors', value.on ? 'bg-accent-ink' : 'bg-rule-strong')}>
            <span
              className={cn(
                'absolute top-[3px] size-[22px] rounded-pill bg-surface shadow transition-[left] duration-150',
                value.on ? 'left-[23px]' : 'left-[3px]',
              )}
            />
          </span>
        </button>
      </div>

      {value.on && childCount === 0 ? (
        <>
          <TextAreaField
            label={`Dans ${name}`}
            value={value.text}
            onChange={(e) => onChange({ ...value, text: e.target.value })}
            placeholder="T-shirts ×5, chargeurs, trousse de toilette…"
          />
          <p className="-mt-1 text-sm text-ink-3">Séparés par des virgules ou des lignes. On peut aussi en ajouter plus tard.</p>
        </>
      ) : null}

      {!value.on && childCount > 0 ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm text-ink-2">
            {name} contient {childCount} élément{plural}. Qu’en faire ?
          </legend>
          {[
            { keep: true, text: `Les garder dans la liste` },
            { keep: false, text: `Les supprimer` },
          ].map((o) => (
            <label key={String(o.keep)} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-surface-2">
              <input
                type="radio"
                name={`${id}-keep`}
                checked={value.keep === o.keep}
                onChange={() => onChange({ ...value, keep: o.keep })}
                className="size-5 accent-accent-ink"
              />
              <span className={cn('text-ink', !o.keep && 'text-bad')}>{o.text}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </div>
  )
}
