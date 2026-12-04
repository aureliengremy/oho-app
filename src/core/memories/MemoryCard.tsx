import { useState } from 'react'
import { Check, ChevronRight, Star, X } from 'lucide-react'
import { Link } from 'react-router'
import { useClient } from '../client'
import { useHousehold } from '../household/useHousehold'
import { isoDay } from '../lib/day'
import { useLiveQuery } from '../sync/useSync'
import { fetchMemory } from './queries'

const hiddenKey = (today: string) => `oho:souvenir-masque:${today}`

const dayFormat = new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const shortDay = (day: string) => dayFormat.format(new Date(`${day}T12:00:00Z`))

/** Sur l'accueil : « Il y a un an », un voyage ou un titre vu ce jour-là. Rien du tout s'il n'y a pas de souvenir. */
export function MemoryCard() {
  const client = useClient()
  const { household, activations, memberById } = useHousehold()
  const today = isoDay()
  const on = (key: string) => activations.some((a) => a.tool_key === key && a.enabled)
  const sources = { trips: on('trips'), watchlist: on('watchlist') }
  const [hidden, setHidden] = useState(() => localStorage.getItem(hiddenKey(today)) === '1')
  const query = useLiveQuery({
    tables: ['trip', 'trip_activity', 'watch_item', 'watch_rating'],
    queryKey: ['souvenir', household.id, today, sources.trips, sources.watchlist],
    queryFn: () => fetchMemory(client, household.id, sources, today),
    enabled: !hidden && (sources.trips || sources.watchlist),
  })
  const memory = query.data
  if (hidden || !memory) return null

  const hide = () => {
    localStorage.setItem(hiddenKey(today), '1')
    setHidden(true)
  }

  const to = memory.kind === 'trip' ? `/voyages/${memory.trip.id}` : `/a-regarder/${memory.item.id}`
  const emoji = memory.kind === 'trip' ? (memory.trip.cover_emoji ?? '🧳') : memory.item.kind === 'series' ? '📺' : '🎬'
  const title =
    memory.kind === 'trip'
      ? memory.trip.title
      : `Vous regardiez ${memory.item.title}`
  const subtitle =
    memory.kind === 'trip'
      ? memory.dayCount > 1
        ? `Vous étiez en voyage · jour ${memory.dayNumber} sur ${memory.dayCount}`
        : 'Vous étiez en voyage'
      : memory.item.kind === 'series'
        ? 'Une série, ensemble'
        : 'Un film, ensemble'

  return (
    <section className="flex flex-col gap-3" aria-labelledby="souvenir">
      <div className="flex items-center gap-2.5">
        <h2 id="souvenir" className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-2">
          Il y a un an
        </h2>
        <span className="h-px flex-1 bg-rule" aria-hidden="true" />
        <span className="font-mono text-[11px] text-ink-3">{shortDay(memory.day)}</span>
      </div>
      <div className="relative rounded-lg bg-surface-2">
        <Link
          to={to}
          className="flex flex-col gap-3 rounded-lg p-4 pr-14 focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="flex items-start gap-3">
            <span className="flex size-11 flex-none items-center justify-center rounded-md bg-accent-tint text-2xl" aria-hidden="true">
              {emoji}
            </span>
            <span className="flex min-w-0 flex-col">
              <b className="font-display text-lg leading-snug font-semibold text-ink">{title}</b>
              <span className="text-sm text-ink-2">{subtitle}</span>
            </span>
          </span>
          {memory.kind === 'trip' && memory.done.length > 0 ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-2">
              {memory.done.slice(0, 3).map((t) => (
                <li key={t} className="flex items-center gap-1">
                  <Check size={14} className="text-ok" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          ) : null}
          {memory.kind === 'watch' && memory.ratings.length > 0 ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-2">
              {memory.ratings.map((r) => (
                <li key={r.user_id} className="flex items-center gap-1">
                  {memberById(r.user_id)?.profile.display_name ?? 'Ancien membre'}
                  <Star size={14} className="fill-current text-accent-ink" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    {r.rating}
                    <span className="sr-only"> sur 5</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <span className="flex items-center gap-1 text-sm font-semibold text-accent-ink">
            {memory.kind === 'trip' ? 'Revoir le voyage' : 'Revoir la fiche'}
            <ChevronRight size={16} aria-hidden="true" />
          </span>
        </Link>
        <button
          type="button"
          onClick={hide}
          aria-label="Masquer ce souvenir"
          className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-pill text-ink-3 hover:bg-card"
        >
          <X size={18} />
        </button>
      </div>
    </section>
  )
}
