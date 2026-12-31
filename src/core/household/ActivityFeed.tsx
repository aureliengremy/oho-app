import { useCallback, useState } from 'react'
import { Heart } from 'lucide-react'
import { useClient } from '../client'
import { cn } from '../lib/cn'
import { clockTime, dayLabel, localDayKey } from '../lib/time'
import { useLiveQuery } from '../sync/useSync'
import { Avatar } from '../ui/Avatar'
import { Skeleton } from '../ui/Skeleton'
import { Toast } from '../ui/Toast'
import { describeActivity } from './activity'
import { fetchRecentActivity, type ActivityEntry } from './queries'
import { useHousehold } from './useHousehold'
import { useThanks } from './useThanks'

const threadColor = { a: 'before:bg-person-a/45', b: 'before:bg-person-b/45', other: 'before:bg-rule-strong' } as const

/**
 * Fil des dernières actions de l'espace, tenu comme un journal : un intertitre par jour, l'heure
 * exacte alignée à droite, et les actions qui se suivent d'une même personne reliées par un fil
 * de sa couleur, comme une conversation (« Tu as coché Lait » pour soi).
 */
export function ActivityFeed({ limit = 5, toolKey }: { limit?: number; toolKey?: string }) {
  const client = useClient()
  const { household, me, memberById } = useHousehold()
  const query = useLiveQuery({
    tables: ['activity_log'],
    queryKey: ['activity', household.id, limit, toolKey ?? 'tout'],
    queryFn: () => fetchRecentActivity(client, household.id, limit, toolKey),
  })
  const thanks = useThanks(query.data?.map((e) => e.id) ?? [])
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  if (query.isPending) return <Skeleton label="Chargement de l’activité…" rows={Math.min(limit, 4)} />
  if (query.isError) return <p className="text-ink-3">L’activité ne s’est pas chargée.</p>
  if (query.data.length === 0)
    return <p className="rounded-lg bg-surface-2 px-4 py-4 text-ink-2">Rien pour l’instant. Ce que vous faites tous les deux apparaîtra ici.</p>

  const days: { key: string; entries: ActivityEntry[] }[] = []
  for (const entry of query.data) {
    const key = localDayKey(entry.created_at)
    const last = days.at(-1)
    if (last?.key === key) last.entries.push(entry)
    else days.push({ key, entries: [entry] })
  }

  return (
    <div className="flex flex-col gap-4">
      {days.map((day) => (
        <section key={day.key} aria-label={dayLabel(day.entries[0].created_at)}>
          <h3 className="flex items-center gap-2.5 pb-1 font-mono text-[11px] tracking-[0.12em] uppercase text-ink-3">
            {dayLabel(day.entries[0].created_at)}
            <span className="h-px flex-1 bg-rule" aria-hidden="true" />
          </h3>
          <ul className="flex flex-col">
            {day.entries.map((entry, i) => {
              const actor = memberById(entry.actor_id)
              const isMe = !!me && entry.actor_id === me.profile.id
              const name = isMe ? 'Tu' : (actor?.profile.display_name ?? 'Quelqu’un')
              const prev = day.entries[i - 1]
              const next = day.entries[i + 1]
              const followsSame = prev?.actor_id === entry.actor_id
              const continues = next?.actor_id === entry.actor_id
              return (
                <li
                  key={entry.id}
                  className={cn(
                    'relative flex items-start gap-3',
                    followsSame ? 'min-h-9 pb-1.5' : 'min-h-12 pt-2 pb-1.5',
                    // Le fil relie les actions qui se suivent de la même personne.
                    continues && 'before:absolute before:top-9 before:bottom-0 before:left-[13px] before:w-0.5 before:rounded-pill',
                    continues && followsSame && 'before:top-0',
                    continues && threadColor[actor?.slot ?? 'other'],
                    followsSame && !continues && 'before:absolute before:top-0 before:h-3 before:left-[13px] before:w-0.5 before:rounded-pill',
                    followsSame && !continues && threadColor[actor?.slot ?? 'other'],
                  )}
                >
                  {followsSame ? (
                    <span className="w-7 flex-none" aria-hidden="true" />
                  ) : (
                    <Avatar
                      name={actor?.profile.display_name ?? 'Quelqu’un'}
                      chosenInitials={actor?.profile.initials}
                      emoji={actor?.profile.avatar_emoji}
                      slot={actor?.slot ?? 'other'}
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-ink-2 [overflow-wrap:anywhere]">
                      {followsSame ? (
                        <span className="sr-only">{name} </span>
                      ) : (
                        <b className="font-semibold text-ink">{name}</b>
                      )}{' '}
                      {describeActivity(entry, isMe)}
                    </p>
                    {isMe
                      ? thanks.received(entry.id).map((r) => (
                          <p key={r.id} className="flex items-center gap-1 text-sm text-ink-3">
                            <Heart size={12} aria-hidden="true" className="fill-current text-accent-ink" />
                            {memberById(r.user_id)?.profile.display_name ?? 'Quelqu’un'} t’a dit merci
                          </p>
                        ))
                      : null}
                  </div>
                  {/* Largeur au contenu (« à l’instant » est plus long que « 14 h 05 ») : c'est le texte qui
                      cède la place, jamais l'écran qui s'élargit. */}
                  <time
                    dateTime={entry.created_at}
                    className="min-w-11 flex-none pt-0.5 text-right font-mono text-xs whitespace-nowrap tabular-nums text-ink-3"
                  >
                    {clockTime(entry.created_at)}
                  </time>
                  {actor && !isMe ? (
                    <ThanksButton
                      on={thanks.mine(entry.id)}
                      name={actor.profile.display_name}
                      onToggle={async (on) => {
                        if (!on) return thanks.unthank(entry.id)
                        const ok = await thanks.thank(entry.id)
                        setToast(
                          ok
                            ? { message: `Merci envoyé à ${actor.profile.display_name}`, undo: () => thanks.unthank(entry.id) }
                            : { message: 'Le merci n’est pas parti. Réessaie.' },
                        )
                      }}
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {toast ? <Toast message={toast.message} actionLabel={toast.undo ? 'Annuler' : undefined} onAction={toast.undo} onDone={closeToast} /> : null}
    </div>
  )
}

/** Le cœur au bout d'une action de l'autre : un merci, retirable. */
function ThanksButton({ on, name, onToggle }: { on: boolean; name: string; onToggle: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Dire merci à ${name}`}
      onClick={() => onToggle(!on)}
      className={cn(
        '-my-2 -mr-2 flex size-11 flex-none items-center justify-center rounded-pill transition-transform active:scale-90',
        on ? 'text-accent-ink' : 'text-ink-3 hover:text-ink-2',
      )}
    >
      <Heart size={18} aria-hidden="true" className={cn(on && 'oho-pop fill-current')} />
    </button>
  )
}
