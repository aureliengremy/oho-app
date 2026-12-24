import { MapPin } from 'lucide-react'
import { Sheet } from '@/core/ui/Sheet'
import { categories, categoryStyle } from '../categories'
import { whenLabel, type AgendaEvent } from '../model'
import { useLook } from '../useLook'
import { WhoAvatars } from './EventRow'

/**
 * Fiche d'un événement, en lecture : il se modifie dans Google Agenda. Elle prend la couleur de sa catégorie,
 * dit pour qui c'est et pourquoi l'app a choisi cette catégorie (A9).
 */
export function EventSheet({ event, zone, onClose }: { event: AgendaEvent | null; zone: string; onClose: () => void }) {
  const lookOf = useLook()
  const look = event ? lookOf(event) : null
  const forWhom = look ? (look.who.length === 1 ? look.members[0]?.profile.display_name : 'Vous deux') : ''
  return (
    <Sheet open={event !== null} onClose={onClose} title={look?.title ?? ''} eyebrow={look?.category ? categories[look.category].label : 'Agenda Google'}>
      {event && look ? (
        <div className="flex flex-col gap-4 pb-2">
          <div style={categoryStyle(look.category)} className="flex items-center gap-3 rounded-lg bg-cat-tint p-3 text-cat">
            <span aria-hidden="true" className="flex size-14 flex-none items-center justify-center rounded-[16px] bg-surface text-3xl leading-none">
              {look.emoji ?? '📅'}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold text-ink first-letter:uppercase">{whenLabel(event, zone)}</p>
              <p className="flex items-center gap-2 text-sm text-ink-2">
                <WhoAvatars members={look.members} />
                Pour : {forWhom}
              </p>
            </div>
          </div>
          {event.location ? (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`}
              target="_blank"
              rel="noreferrer"
              className="-mx-2 flex min-h-11 items-center gap-2 rounded-md px-2 font-semibold text-accent-ink hover:bg-accent-tint"
            >
              <MapPin size={18} aria-hidden="true" className="flex-none" />
              <span className="min-w-0 break-words">{event.location}</span>
            </a>
          ) : null}
          {event.description ? <p className="whitespace-pre-line break-words text-ink">{event.description}</p> : null}
          <p className="text-sm text-ink-3">
            {look.reason
              ? `Catégorie devinée d’après « ${look.reason} »${look.title !== event.title ? ` · titre dans Google : « ${event.title} »` : ''}. `
              : 'Aucune catégorie reconnue : un emoji en tête du titre dans Google en choisit une. '}
            Pour le modifier, passe par Google Agenda : OhO l’affichera à la prochaine mise à jour.
          </p>
        </div>
      ) : null}
    </Sheet>
  )
}
