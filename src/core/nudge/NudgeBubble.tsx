import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useHousehold } from '../household/useHousehold'
import { clockTime } from '../lib/time'
import { Avatar } from '../ui/Avatar'
import { celebrateCrossed, celebrateReceived } from './celebrate'
import { signOf } from './signs'
import type { Nudge } from './useNudges'

/** Les bulles déjà fêtées pendant cette ouverture de l'app : un retour sur l'accueil ne rejoue pas la fête. */
const celebrated = new Set<string>()

/**
 * Sous la salutation : le dernier signe reçu (« Aurélien pense à toi »). Elle arrive avec un rebond, l'emoji
 * bat deux fois et quelques cœurs s'envolent (B7) ; une pensée croisée fait la double explosion (B8).
 * Touchée, elle s'efface ; « Renvoyer » répond.
 */
export function NudgeBubble({ nudge, onSeen, onReply }: { nudge: Nudge; onSeen: () => void; onReply: () => void }) {
  const { memberById } = useHousehold()
  const from = memberById(nudge.from_user)
  const name = from?.profile.display_name ?? 'Quelqu’un'
  const sign = signOf(nudge.sign)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (celebrated.has(nudge.id)) return
    celebrated.add(nudge.id)
    const t = window.setTimeout(() => (nudge.crossed ? celebrateCrossed() : celebrateReceived(ref.current)), 350)
    return () => window.clearTimeout(t)
  }, [nudge.id, nudge.crossed])

  return (
    <div ref={ref} className="oho-bubble-in mt-2 flex items-center gap-1 self-stretch rounded-lg bg-accent-tint py-1 pr-1 pl-1 text-sm text-accent-ink">
      <Avatar name={name} chosenInitials={from?.profile.initials} emoji={from?.profile.avatar_emoji} slot={from?.slot ?? 'other'} className="size-6 text-[9px]" />
      <p className="flex min-w-0 flex-1 flex-col px-1 leading-tight">
        <b className="font-semibold">
          <span aria-hidden="true" className="oho-beat inline-block">
            {sign.emoji}
          </span>{' '}
          {sign.said(name, nudge.big)}
          {nudge.crossed ? <span className="font-normal"> · en même temps que toi 💞</span> : null}
        </b>
        <time dateTime={nudge.created_at} className="font-mono text-xs opacity-80">
          {clockTime(nudge.created_at)}
        </time>
      </p>
      <button type="button" onClick={onReply} className="min-h-11 flex-none rounded-md px-2 font-semibold hover:bg-surface/40">
        Renvoyer
      </button>
      <button type="button" onClick={onSeen} aria-label="Effacer le clin d’œil" className="flex size-11 flex-none items-center justify-center rounded-md hover:bg-surface/40">
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}
