import { useState } from 'react'
import { Sheet } from '../ui/Sheet'
import { signs, type SignKey } from './signs'

/** Les quatre signes : un toucher, c'est envoyé. */
export function NudgeSheet({
  open,
  partnerName,
  onClose,
  onSend,
}: {
  open: boolean
  partnerName: string
  onClose: () => void
  onSend: (sign: SignKey) => Promise<'ok' | 'too-soon' | 'failed'>
}) {
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const close = () => {
    setProblem(null)
    onClose()
  }

  return (
    <Sheet open={open} onClose={close} title={`Un clin d’œil à ${partnerName}`} eyebrow="Sans écrire">
      <ul className="grid grid-cols-2 gap-3">
        {signs.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                const result = await onSend(s.key)
                setBusy(false)
                if (result === 'ok') close()
                else setProblem(result === 'too-soon' ? 'Un clin d’œil par minute : réessaie dans un instant.' : 'Pas envoyé. Vérifie la connexion puis réessaie.')
              }}
              className="flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-lg bg-surface-2 px-3 py-3 font-semibold text-ink transition-transform hover:bg-card active:scale-[.97] disabled:opacity-60"
            >
              <span className="text-2xl" aria-hidden="true">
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
        <p className="text-sm text-ink-3">{partnerName} reçoit une notification ; pas de texte, pas d’historique.</p>
      )}
    </Sheet>
  )
}
