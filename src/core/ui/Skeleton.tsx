import { cn } from '../lib/cn'

/**
 * Chargement en squelette : le libellé mono reste lisible au-dessus (et annoncé), puis des rangées
 * qui ont la forme du contenu à venir et respirent lentement. Immobiles si le mouvement est réduit.
 */
export function Skeleton({
  label,
  rows = 4,
  thumb = false,
  className,
}: {
  label: string
  rows?: number
  /** Une vignette à gauche de chaque rangée (affiche d'un titre, icône d'une dépense). */
  thumb?: boolean
  className?: string
}) {
  return (
    <div role="status" className={cn('flex flex-col', className)}>
      <p className="border-b border-rule pb-2 font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">{label}</p>
      <ul className="divide-y divide-rule" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-3 py-3">
            {thumb ? <span className="oho-skeleton h-12 w-9 flex-none rounded-sm" /> : <span className="oho-skeleton size-6 flex-none rounded-sm" />}
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="oho-skeleton h-2.5 rounded-pill" style={{ width: `${[62, 48, 70, 54, 66][i % 5]}%` }} />
              <span className="oho-skeleton h-2 w-1/4 rounded-pill opacity-70" />
            </span>
            <span className="oho-skeleton h-4 w-12 flex-none rounded-pill" />
          </li>
        ))}
      </ul>
    </div>
  )
}
