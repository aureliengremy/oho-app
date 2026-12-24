import { Fragment, useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { useHousehold } from '@/core/household/useHousehold'
import { ScreenHeader } from '@/core/layout/ScreenHeader'
import { cn } from '@/core/lib/cn'
import { ConnectionBanner } from '@/core/sync/ConnectionStatus'
import { Button } from '@/core/ui/Button'
import { confettiShower } from '@/core/celebrate/fx'
import { categoryStyle, type CategoryKey } from './categories'
import { EventRow } from './components/EventRow'
import { useLook } from './useLook'
import { EventSheet } from './components/EventSheet'
import {
  addDays,
  clockIn,
  dayLabel,
  daysBetween,
  firstDay,
  soonLabel,
  timeLabel,
  whenLabel,
  eventDays,
  gridRange,
  groupByDay,
  LIST_DAYS,
  monthGrid,
  monthLabel,
  monthOf,
  shiftMonth,
  todayIn,
  WEEKDAYS,
  type AgendaEvent,
} from './model'
import { AgendaError } from './queries'
import { useAgenda } from './useAgenda'
import { usePullToRefresh } from './usePullToRefresh'
import { Skeleton } from '@/core/ui/Skeleton'

type View = 'liste' | 'mois'

const clock = new Intl.DateTimeFormat('fr-CA', { hour: 'numeric', minute: '2-digit' })

/** Agenda Google commun, en lecture : la liste des jours à venir ou la grille d'un mois. */
export function AgendaScreen() {
  const [params, setParams] = useSearchParams()
  const view: View = params.get('vue') === 'mois' ? 'mois' : 'liste'
  const [opened, setOpened] = useState<AgendaEvent | null>(null)
  // Les jours se comptent dans le fuseau de l'espace, comme côté serveur.
  const zone = useHousehold().household.timezone
  const today = todayIn(zone)
  const month = /^\d{4}-\d{2}$/.test(params.get('mois') ?? '') ? (params.get('mois') as string) : monthOf(today)
  const range = view === 'mois' ? gridRange(month) : { from: today, to: addDays(today, LIST_DAYS) }
  const agenda = useAgenda(range.from, range.to)
  // Après un « tirer pour actualiser », une puce « À jour » confirme pendant 1,5 s.
  const [fresh, setFresh] = useState(false)
  const { pull, ready } = usePullToRefresh(async () => {
    await agenda.refresh()
    setFresh(true)
    window.setTimeout(() => setFresh(false), 1500)
  })

  const setView = (next: View) =>
    setParams((p) => {
      if (next === 'mois') p.set('vue', 'mois')
      else {
        p.delete('vue')
        p.delete('mois')
      }
      return p
    }, { replace: true })

  return (
    <div className="flex flex-col pb-24">
      <ScreenHeader
        title="Agenda"
        actions={
          <button
            type="button"
            onClick={() => void agenda.refresh()}
            disabled={agenda.isFetching}
            aria-label="Actualiser l’agenda"
            className="flex size-11 items-center justify-center rounded-pill text-accent-ink hover:bg-accent-tint disabled:opacity-60"
          >
            <RefreshCw size={20} aria-hidden="true" className={cn(agenda.isFetching && 'animate-spin')} />
          </button>
        }
      />
      <ConnectionBanner updatedAt={agenda.dataUpdatedAt || undefined} />

      {/* Tirer pour actualiser : une pastille descend avec résistance, tourne pendant le rechargement,
          puis la liste revient en place avec un élastique. */}
      <div
        className={cn('flex items-center justify-center overflow-hidden', pull === 0 && 'transition-[height] duration-300 ease-[cubic-bezier(0.3,1.4,0.5,1)]')}
        style={{ height: pull > 0 ? pull : agenda.isFetching && !agenda.isPending ? 48 : fresh ? 40 : 0 }}
      >
        {fresh && pull === 0 && !agenda.isFetching ? (
          <p role="status" className="oho-toast rounded-pill bg-ok-tint px-3 py-1 text-sm font-semibold text-ok">
            À jour
          </p>
        ) : pull > 0 || agenda.isFetching ? (
          <p role="status" className="flex items-center gap-2 text-sm text-ink-3">
            <span className="flex size-10 items-center justify-center rounded-pill border border-rule bg-surface text-accent-ink shadow-sm">
              <RefreshCw
                size={18}
                aria-hidden="true"
                className={cn(pull === 0 && 'oho-spin')}
                style={pull > 0 ? { transform: `rotate(${pull * 3}deg)` } : undefined}
              />
            </span>
            {pull > 0 ? (ready ? 'Relâche pour actualiser' : 'Tire pour actualiser') : <span className="sr-only">Actualisation…</span>}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 px-5 pt-1 pb-2">
        <div role="radiogroup" aria-label="Affichage" className="flex rounded-pill bg-surface-2 p-1">
          {(['liste', 'mois'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn('min-h-11 flex-1 rounded-pill text-sm font-semibold', view === v ? 'bg-accent-ink text-surface' : 'text-ink-2')}
            >
              {v === 'liste' ? 'Liste' : 'Mois'}
            </button>
          ))}
        </div>
        {agenda.data ? (
          <p className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
            Agenda Google · lu à {clock.format(new Date(agenda.data.fetched_at))}
          </p>
        ) : null}
      </div>

      {agenda.isPending ? (
        <Skeleton label="Chargement de l’agenda…" className="px-5 py-4" />
      ) : !agenda.data ? (
        <div className="flex flex-col items-start gap-3 px-5 py-6">
          <p className="text-ink-2">
            {agenda.error instanceof AgendaError ? agenda.error.message : 'L’agenda ne s’est pas chargé. Vérifie la connexion puis réessaie.'}
          </p>
          <Button onClick={() => void agenda.refresh()}>Réessayer</Button>
        </div>
      ) : view === 'liste' ? (
        <ListView events={agenda.data.events} zone={zone} today={today} onOpen={setOpened} />
      ) : (
        <MonthView
          events={agenda.data.events}
          zone={zone}
          today={today}
          month={month}
          onMonth={(m) => setParams((p) => (p.set('mois', m), p), { replace: true })}
          onOpen={setOpened}
        />
      )}

      <EventSheet event={opened} zone={zone} onClose={() => setOpened(null)} />
    </div>
  )
}

/** L'heure qui avance pendant que l'écran est ouvert (la ligne « maintenant », « dans 59 min »). */
function useNow(every = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), every)
    return () => window.clearInterval(t)
  }, [every])
  return now
}

/** La ligne « maintenant » du jour même : un point qui bat et l'heure (A4). */
function NowLine({ now, zone }: { now: Date; zone: string }) {
  return (
    <li aria-label={`Il est ${clockIn(now, zone)}`} className="flex items-center gap-1.5 py-0.5 font-mono text-[11px] font-semibold text-bad">
      <span aria-hidden="true" className="oho-now size-2.5 flex-none rounded-pill bg-bad" />
      {clockIn(now, zone)}
      <span aria-hidden="true" className="h-0.5 flex-1 rounded-pill bg-bad/70" />
    </li>
  )
}

function ListView({ events, zone, today, onOpen }: { events: AgendaEvent[]; zone: string; today: string; onOpen: (e: AgendaEvent) => void }) {
  const now = useNow()
  const look = useLook()
  const days = groupByDay(events, zone, today, addDays(today, LIST_DAYS))
  if (days.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 px-8 py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-[18px] bg-accent-tint text-accent-ink">
          <CalendarDays size={24} aria-hidden="true" />
        </span>
        <h2 className="font-display text-xl font-semibold text-ink">Rien de prévu</h2>
        <p className="text-ink-2">Aucun événement dans les {LIST_DAYS} prochains jours. Ajoutez-en dans Google Agenda.</p>
      </div>
    )
  }
  // Le grand moment le plus proche (voyage, anniversaire) a sa carte « J-17 » en tête (A8).
  const milestone = days
    .flatMap((d) => d.events)
    .find((e) => firstDay(e, zone) >= today && look(e).milestone)
  const nowMs = now.getTime()
  return (
    <>
      {milestone ? <Countdown event={milestone} zone={zone} today={today} onOpen={onOpen} /> : null}
      {days.map(({ day, events: list }) => {
        const isToday = day === today
        // Aujourd'hui : les événements finis s'estompent, la ligne « maintenant » se glisse avant le prochain.
        const timed = (e: AgendaEvent) => !e.allDay && timeLabel(e, day, zone) !== 'Suite'
        const ended = (e: AgendaEvent) => isToday && timed(e) && Date.parse(e.end) <= nowMs
        const nextIndex = isToday ? list.findIndex((e) => timed(e) && Date.parse(e.start) > nowMs) : -1
        const lineAt = isToday ? (nextIndex === -1 ? list.length : nextIndex) : -1
        return (
          <section key={day} aria-label={dayLabel(day, today)} className="px-5">
            <h2 className={cn('flex items-center gap-2 pt-4 pb-2 font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase', isToday ? 'text-accent-ink' : 'text-ink-3')}>
              {dayLabel(day, today)}
              <span aria-hidden="true" className="h-px flex-1 bg-rule" />
            </h2>
            <ul className="flex flex-col gap-2">
              {list.map((event, i) => (
                <Fragment key={event.id}>
                  {i === lineAt && list.some((e) => timed(e)) ? <NowLine now={now} zone={zone} /> : null}
                  <EventRow
                    event={event}
                    day={day}
                    zone={zone}
                    onOpen={onOpen}
                    past={ended(event)}
                    soon={i === nextIndex && Date.parse(event.start) - nowMs < 6 * 3_600_000 ? soonLabel(event.start, now) : undefined}
                  />
                </Fragment>
              ))}
              {lineAt === list.length && list.some((e) => timed(e)) ? <NowLine now={now} zone={zone} /> : null}
            </ul>
          </section>
        )
      })}
    </>
  )
}

/** Les confettis du jour J ne tombent qu'une fois par événement. */
const CELEBRATED = 'oho-agenda-fete'

/** La carte « J-17 » d'un grand moment ; le jour même, « C'est aujourd'hui ! » et des confettis (A8). */
function Countdown({ event, zone, today, onOpen }: { event: AgendaEvent; zone: string; today: string; onOpen: (e: AgendaEvent) => void }) {
  const look = useLook()(event)
  const days = daysBetween(today, firstDay(event, zone))
  useEffect(() => {
    if (days !== 0) return
    const key = `${event.id}:${today}`
    try {
      if (localStorage.getItem(CELEBRATED) === key) return
      localStorage.setItem(CELEBRATED, key)
    } catch {
      // Stockage indisponible : la fête a lieu quand même.
    }
    const t = window.setTimeout(confettiShower, 400)
    return () => window.clearTimeout(t)
  }, [days, event.id, today])
  return (
    <div className="px-5 pt-2">
      <button
        type="button"
        onClick={() => onOpen(event)}
        style={categoryStyle(look.category)}
        className="relative flex w-full items-center gap-3 overflow-hidden rounded-lg bg-cat-tint px-4 py-3 text-left text-cat"
      >
        <span aria-hidden="true" className="oho-float absolute top-2 right-3 text-lg">
          {look.emoji}
        </span>
        {days === 0 ? (
          <span className="font-display text-2xl leading-none font-semibold">C’est aujourd’hui !</span>
        ) : (
          <span className="flex-none font-display text-4xl leading-none font-semibold whitespace-nowrap tabular-nums" aria-label={`Dans ${days} jour${days > 1 ? 's' : ''}`}>
            <span className="mr-0.5 font-mono text-sm font-semibold">J-</span>
            {days}
          </span>
        )}
        <span className="flex min-w-0 flex-col pr-6 text-sm leading-snug">
          <b className="truncate font-semibold text-ink">{look.title}</b>
          <span className="first-letter:uppercase">{whenLabel(event, zone)}</span>
        </span>
      </button>
    </div>
  )
}

function MonthView({
  events,
  zone,
  today,
  month,
  onMonth,
  onOpen,
}: {
  events: AgendaEvent[]
  zone: string
  today: string
  month: string
  onMonth: (month: string) => void
  onOpen: (e: AgendaEvent) => void
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const selected = picked && monthOf(picked) === month ? picked : monthOf(today) === month ? today : `${month}-01`
  const look = useLook()
  // Par jour : la couleur de chaque événement (A6), l'emoji d'un grand moment, et les bandes des séjours.
  const marks = new Map<string, { count: number; dots: (CategoryKey | null)[]; emoji?: string; band?: { first: boolean; last: boolean; category: CategoryKey | null } }>()
  for (const event of events) {
    const l = look(event)
    const days = eventDays(event, zone)
    days.forEach((day, i) => {
      const m = marks.get(day) ?? { count: 0, dots: [] }
      m.count++
      if (days.length > 1) m.band = { first: i === 0 || (m.band?.first ?? false), last: i === days.length - 1 || (m.band?.last ?? false), category: m.band?.category ?? l.category }
      else m.dots.push(l.category)
      if (l.milestone && l.category === 'fete' && !m.emoji) m.emoji = l.emoji ?? undefined
      marks.set(day, m)
    })
  }
  // Le mois glisse du côté où l'on va (C4), au bouton comme au balayage.
  const [direction, setDirection] = useState<'next' | 'prev' | null>(null)
  const go = (n: number) => {
    setDirection(n > 0 ? 'next' : 'prev')
    onMonth(shiftMonth(month, n))
  }
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const dayEvents = groupByDay(events, zone, selected, addDays(selected, 1))[0]?.events ?? []
  const long = new Intl.DateTimeFormat('fr-CA', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="flex flex-col gap-4 px-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Mois précédent"
          className="-ml-3 flex size-11 items-center justify-center rounded-pill text-ink hover:bg-surface-2"
        >
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h2 className="font-display text-xl font-semibold text-ink" aria-live="polite">
          {monthLabel(month)}
        </h2>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Mois suivant"
          className="-mr-3 flex size-11 items-center justify-center rounded-pill text-ink hover:bg-surface-2"
        >
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>

      <table
        key={month}
        className={cn('w-full table-fixed border-collapse touch-pan-y', direction === 'next' && 'oho-slide-next', direction === 'prev' && 'oho-slide-prev')}
        onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
        onPointerUp={(e) => {
          const start = swipe.current
          swipe.current = null
          if (!start) return
          const dx = e.clientX - start.x
          if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - start.y)) go(dx < 0 ? 1 : -1)
        }}
        onPointerCancel={() => (swipe.current = null)}
      >
        <thead>
          <tr>
            {WEEKDAYS.map((d) => (
              <th key={d} scope="col" className="pb-1 font-mono text-[11px] font-normal tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week) => (
            <tr key={week[0]}>
              {week.map((day) => {
                const mark = marks.get(day)
                const count = mark?.count ?? 0
                const inMonth = monthOf(day) === month
                const label = `${long.format(new Date(`${day}T00:00:00Z`))}${count ? `, ${count} événement${count > 1 ? 's' : ''}` : ''}`
                return (
                  <td key={day} className="relative p-0.5">
                    <button
                      type="button"
                      onClick={() => (inMonth ? setPicked(day) : go(day < `${month}-01` ? -1 : 1))}
                      aria-label={label}
                      aria-pressed={day === selected}
                      aria-current={day === today ? 'date' : undefined}
                      className={cn(
                        'relative flex min-h-14 w-full flex-col items-center justify-start gap-1 rounded-md pt-1 text-sm tabular-nums',
                        inMonth ? 'text-ink' : 'text-ink-3',
                        day === selected && 'outline-2 -outline-offset-2 outline-accent-ink',
                      )}
                    >
                      <span className={cn('flex size-6 items-center justify-center rounded-pill', day === today && 'bg-accent-ink font-semibold text-surface')}>
                        {Number(day.slice(8))}
                      </span>
                      <span className="flex max-w-8 flex-wrap justify-center gap-0.5" aria-hidden="true">
                        {mark?.emoji ? (
                          <span className="text-xs leading-none">{mark.emoji}</span>
                        ) : (
                          mark?.dots.slice(0, 4).map((c, i) => <span key={i} style={categoryStyle(c)} className={cn('size-1.5 rounded-pill', c ? 'bg-cat' : 'bg-accent')} />)
                        )}
                        {mark && mark.dots.length > 4 ? <span className="font-mono text-[9px] leading-none text-ink-3">+</span> : null}
                      </span>
                      {mark?.band ? (
                        <span
                          aria-hidden="true"
                          style={categoryStyle(mark.band.category)}
                          className={cn('absolute bottom-1 h-1.5', mark.band.category ? 'bg-cat' : 'bg-accent', mark.band.first ? 'left-1.5 rounded-l-pill' : '-left-0.5', mark.band.last ? 'right-1.5 rounded-r-pill' : '-right-0.5')}
                        />
                      ) : null}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <section aria-label={dayLabel(selected, today)} className="flex flex-col gap-2">
        <h2 className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">{dayLabel(selected, today)}</h2>
        {dayEvents.length === 0 ? (
          <p className="text-ink-2">Rien de prévu ce jour-là.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {dayEvents.map((event) => (
              <EventRow key={event.id} event={event} day={selected} zone={zone} onOpen={onOpen} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
