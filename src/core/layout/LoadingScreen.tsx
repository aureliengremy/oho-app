import { Nazar } from '../ui/Nazar'

/** Écran de chargement : l'œil de nazar de l'icône cligne au-dessus du libellé. */
export function LoadingScreen({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 bg-surface" role="status">
      <Nazar className="size-11" blink />
      <p className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">{label}</p>
    </div>
  )
}
