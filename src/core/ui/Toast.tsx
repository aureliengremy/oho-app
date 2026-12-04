import { useEffect } from 'react'

/**
 * Petit toast au-dessus de la barre du bas et du champ d'ajout : il confirme une action (« Lait ajouté ») et peut
 * proposer « Annuler ». Il glisse à l'arrivée et disparaît seul après `duration` ms.
 */
export function Toast({
  message,
  actionLabel,
  onAction,
  onDone,
  duration = 5000,
}: {
  message: string
  actionLabel?: string
  onAction?: () => void
  onDone: () => void
  duration?: number
}) {
  useEffect(() => {
    const t = window.setTimeout(onDone, duration)
    return () => window.clearTimeout(t)
  }, [message, duration, onDone])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(8.75rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4">
      {/* L'annonce aux lecteurs d'écran reste celle de l'écran (aria-live) : pas de second role="status". */}
      <div
        className="oho-toast pointer-events-auto flex min-h-12 w-full max-w-md items-center gap-3 rounded-lg bg-ink py-1 pr-1 pl-4 text-sm text-surface shadow-lg"
      >
        <span className="flex-1">{message}</span>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={() => {
              onAction()
              onDone()
            }}
            className="min-h-11 rounded-md px-3 font-semibold text-accent-tint hover:bg-surface/10"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  )
}
