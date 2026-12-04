import { cn } from '../lib/cn'

/**
 * L'œil de nazar de l'icône, en petit motif : verre océan, blanc, iris turquoise, pupille.
 * Dessiné avec les jetons, donc juste en clair comme en sombre. `blink` le fait cligner (chargement).
 */
export function Nazar({ className, blink = false }: { className?: string; blink?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('flex-none', className)} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="var(--accent)" />
      <circle cx="24" cy="24" r="14.5" fill="var(--surface)" />
      <circle cx="24" cy="24" r="10.5" fill="color-mix(in srgb, var(--s3) 75%, var(--surface))" />
      <circle cx="24" cy="24" r="6" fill="var(--ink)" />
      <circle cx="21.2" cy="21.2" r="1.6" fill="var(--surface)" opacity="0.7" />
      {blink ? <rect x="8" y="8" width="32" height="32" rx="16" fill="var(--accent)" className="oho-blink" /> : null}
    </svg>
  )
}
