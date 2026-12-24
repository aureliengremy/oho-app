import { MapPin } from 'lucide-react'
import { useHousehold } from '@/core/household/useHousehold'
import type { Member } from '@/core/household/queries'
import { cn } from '@/core/lib/cn'
import { Avatar } from '@/core/ui/Avatar'
import { categoryStyle, lookOf } from '../categories'
import { timeLabel, type AgendaEvent } from '../model'

/** La catégorie, l'icône et qui, pour un événement : les membres de l'espace servent à reconnaître les prénoms. */
export function useLook() {
  const { members } = useHousehold()
  const people = members.map((m) => ({ id: m.profile.id, name: m.profile.display_name, initials: m.profile.initials }))
  return (event: AgendaEvent) => {
    const look = lookOf(event.title, people)
    // Un seul prénom : son avatar ; aucun ou les deux : c'est pour vous deux.
    const who = look.who.length === 1 ? members.filter((m) => m.profile.id === look.who[0]) : members.slice(0, 2)
    return { ...look, members: who }
  }
}

/** Un ou deux avatars qui se chevauchent, comme le duo de l'accueil. */
export function WhoAvatars({ members, className }: { members: Member[]; className?: string }) {
  return (
    <span className={cn('flex flex-none', className)}>
      {members.map((m, i) => (
        <Avatar
          key={m.profile.id}
          name={m.profile.display_name}
          chosenInitials={m.profile.initials}
          emoji={m.profile.avatar_emoji}
          slot={m.slot}
          className={cn('size-6 text-[9px] ring-2 ring-surface-2', i > 0 && '-ml-2')}
        />
      ))}
    </span>
  )
}

/**
 * Une ligne d'événement (lot 21) : un filet et une pastille de la couleur de la catégorie, l'heure (mono),
 * le titre, le lieu, et qui est concerné. `past` l'estompe ; `soon` (« dans 59 min ») annonce le prochain.
 */
export function EventRow({
  event,
  day,
  zone,
  onOpen,
  past = false,
  soon,
}: {
  event: AgendaEvent
  day: string
  zone: string
  onOpen: (event: AgendaEvent) => void
  past?: boolean
  soon?: string
}) {
  const look = useLook()(event)
  const time = timeLabel(event, day, zone)
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(event)}
        style={categoryStyle(look.category)}
        className={cn(
          'relative flex min-h-[52px] w-full items-center gap-3 overflow-hidden rounded-lg bg-surface-2 py-2 pr-3 pl-3 text-left transition-[transform,opacity] hover:bg-card focus-visible:outline-2 focus-visible:outline-accent active:scale-[.98]',
          past && 'opacity-55',
        )}
      >
        {look.category ? <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-sm bg-cat" /> : null}
        <span aria-hidden="true" className="flex size-8 flex-none items-center justify-center rounded-[10px] bg-cat-tint text-base leading-none">
          {look.emoji ?? <span className="size-2 rounded-pill bg-accent" />}
        </span>
        <span className="w-16 flex-none font-mono text-xs leading-tight text-ink-3 tabular-nums">{time}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn('truncate font-semibold text-ink', past && 'line-through decoration-1')}>{look.title}</span>
          {event.location ? (
            <span className="flex items-center gap-1 truncate text-sm text-ink-3">
              <MapPin size={13} aria-hidden="true" className="flex-none" />
              <span className="truncate">{event.location}</span>
            </span>
          ) : null}
          {soon ? <span className="mt-0.5 self-start rounded-pill bg-accent-tint px-1.5 font-mono text-[11px] font-semibold text-accent-ink">{soon}</span> : null}
        </span>
        <WhoAvatars members={look.members} />
      </button>
    </li>
  )
}
