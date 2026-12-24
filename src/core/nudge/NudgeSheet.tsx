import { useRef, useState } from 'react'
import { cn } from '../lib/cn'
import { haptic } from '../lib/haptics'
import { Sheet } from '../ui/Sheet'
import { newSigns, signs, type SignKey } from './signs'

/** Au-delà de ce temps d'appui, le signe part en version XXL (B4). */
const HOLD_MS = 550

type Result = 'ok' | 'crossed' | 'too-soon' | 'failed'

/** Les huit signes : un toucher, c'est envoyé ; garder le doigt, c'est la version XXL. */
export function NudgeSheet({
  open,
  partnerName,
  onClose,
  onSend,
}: {
  open: boolean
  partnerName: string
  onClose: () => void
  onSend: (sign: SignKey, big: boolean) => Promise<Result>
}) {
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [holding, setHolding] = useState<SignKey | null>(null)
  const armed = useRef<SignKey | null>(null)
  const pressed = useRef<SignKey | null>(null)
  const timer = useRef<number | null>(null)
  const close = () => {
    setProblem(null)
    onClose()
  }
  const stopHold = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    pressed.current = null
    setHolding(null)
  }

  const send = async (key: SignKey, big: boolean) => {
    if (busy) return
    setBusy(true)
    const result = await onSend(key, big)
    setBusy(false)
    if (result === 'ok' || result === 'crossed') close()
    else setProblem(result === 'too-soon' ? 'Un clin d’œil par minute : réessaie dans un instant.' : 'Pas envoyé. Vérifie la connexion puis réessaie.')
  }

  return (
    <Sheet open={open} onClose={close} title={`Un clin d’œil à ${partnerName}`} eyebrow="Sans écrire">
      <ul className="grid grid-cols-2 gap-3">
        {signs.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              disabled={busy}
              onPointerDown={(e) => {
                if (e.button !== 0) return
                armed.current = null
                pressed.current = s.key
                setHolding(s.key)
                timer.current = window.setTimeout(() => {
                  armed.current = s.key
                  haptic(15)
                }, HOLD_MS)
              }}
              onPointerUp={() => {
                if (pressed.current !== s.key) return
                const big = armed.current === s.key
                stopHold()
                void send(s.key, big)
              }}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              onContextMenu={(e) => e.preventDefault()}
              // Clavier (Entrée, Espace) : pas de pointeur, le signe part en version normale.
              onClick={(e) => {
                if (e.detail === 0) void send(s.key, false)
              }}
              className="relative flex min-h-20 w-full touch-manipulation flex-col items-center justify-center gap-1 rounded-lg bg-surface-2 px-3 py-3 font-semibold text-ink transition-transform select-none [-webkit-touch-callout:none] hover:bg-card active:scale-[.96] disabled:opacity-60"
            >
              {holding === s.key ? <span aria-hidden="true" className="oho-arm pointer-events-none absolute inset-0 rounded-lg border-2 border-love" /> : null}
              {newSigns.includes(s.key) ? (
                <span className="absolute top-1.5 right-2 rounded-pill bg-accent-tint px-1.5 font-mono text-[9px] tracking-wider text-accent-ink uppercase">nouveau</span>
              ) : null}
              <span className={cn('text-2xl', holding === s.key && 'oho-arm-emoji')} aria-hidden="true">
                {s.emoji}
              </span>
              {s.label}
            </button>
          </li>
        ))}
      </ul>
      {problem ? (
        <p role="alert" className="rounded-md bg-bad-tint px-4 py-2 text-sm text-bad">
          {problem}
        </p>
      ) : (
        <p className="text-sm text-ink-3">Garde le doigt sur un signe pour l’envoyer en XXL. {partnerName} reçoit une notification, sans texte ni historique.</p>
      )}
    </Sheet>
  )
}
