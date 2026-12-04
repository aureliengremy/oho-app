import { X } from 'lucide-react'
import { useHousehold } from '../household/useHousehold'
import { clockTime } from '../lib/time'
import { Avatar } from '../ui/Avatar'
import { signOf } from './signs'
import type { Nudge } from './useNudges'

/** Sous la salutation : le dernier signe reçu (« Aurélien pense à toi »). Touché, il s'efface ; « Renvoyer » répond. */
export function NudgeBubble({ nudge, onSeen, onReply }: { nudge: Nudge; onSeen: () => void; onReply: () => void }) {
  const { memberById } = useHousehold()
  const from = memberById(nudge.from_user)
  const name = from?.profile.display_name ?? 'Quelqu’un'
  const sign = signOf(nudge.sign)
  return (
    <div className="oho-toast mt-2 flex items-center gap-1 self-stretch rounded-lg bg-accent-tint py-1 pr-1 pl-1 text-sm text-accent-ink">
      <Avatar name={name} chosenInitials={from?.profile.initials} emoji={from?.profile.avatar_emoji} slot={from?.slot ?? 'other'} className="size-6 text-[9px]" />
      <p className="flex min-w-0 flex-1 flex-col px-1 leading-tight">
        <b className="font-semibold">
          <span aria-hidden="true">{sign.emoji} </span>
          {sign.said(name)}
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
