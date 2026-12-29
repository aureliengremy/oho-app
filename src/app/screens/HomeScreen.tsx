import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ActivityFeed } from '@/core/household/ActivityFeed'
import { useHousehold } from '@/core/household/useHousehold'
import { greeting } from '@/core/lib/time'
import { Avatar } from '@/core/ui/Avatar'
import { Nazar } from '@/core/ui/Nazar'
import { cn } from '@/core/lib/cn'
import { ripple } from '@/core/ui/ripple'
import { PartnerNews } from '@/core/household/PartnerNews'
import { MemoryCard } from '@/core/memories/MemoryCard'
import { NudgeBubble } from '@/core/nudge/NudgeBubble'
import { NudgeSheet } from '@/core/nudge/NudgeSheet'
import { celebrateCrossed, celebrateSign } from '@/core/nudge/celebrate'
import { signOf } from '@/core/nudge/signs'
import { useNudges } from '@/core/nudge/useNudges'
import { MilestoneCard, TogetherLine } from '@/core/together/TogetherCards'
import { Toast } from '@/core/ui/Toast'
import { activeTools, tools } from '@/tools/registry'

// Les cartes d'accueil des outils (« Prochain projet »…). Leur code part dès le démarrage, en même
// temps que l'espace, au lieu d'attendre l'affichage de l'accueil pour commencer à se charger.
const homeCards = tools.flatMap((t) => {
  if (!t.homeCard) return []
  const loading = t.homeCard()
  loading.catch(() => {}) // L'erreur éventuelle s'affiche au rendu de la carte, pas en console.
  return [{ key: t.key, Card: lazy(() => loading) }]
})

/** Titre de section fileté : étiquette, compteur facultatif, filet jusqu'au lien. */
function SectionTitle({ children, count, action }: { children: string; count?: number; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <h2 className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-2">{children}</h2>
      {count !== undefined ? (
        <span className="font-mono text-[11px] text-ink-3 tabular-nums">{String(count).padStart(2, '0')}</span>
      ) : null}
      <span className="h-px flex-1 bg-rule" aria-hidden="true" />
      {action}
    </div>
  )
}

/** La cascade d'arrivée ne se joue qu'à la première ouverture de l'accueil, pas à chaque retour sur l'onglet (C1). */
let cascaded = false

export function HomeScreen() {
  const [cascade] = useState(() => {
    const first = !cascaded
    cascaded = true
    return first
  })
  const { household, activations, me, members } = useHousehold()
  const enabled = activeTools(activations)
  const firstName = me?.profile.display_name ?? ''
  const partner = members.find((m) => m.profile.id !== me?.profile.id)
  const nudges = useNudges()
  const [signing, setSigning] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const closeSent = useCallback(() => setSent(null), [setSent])
  // Le duo d'avatars : toucher l'autre ouvre les signes, toucher le sien ouvre les Réglages (B2).
  const partnerAvatar = useRef<HTMLSpanElement>(null)
  const myAvatar = useRef<HTMLSpanElement>(null)

  return (
    <div className={cn('flex flex-col gap-8 px-5 pt-[max(16px,env(safe-area-inset-top))] pb-8', cascade && 'oho-cascade')}>
      <header className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
            {household.name}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-[var(--ls-head)] text-ink">
            {greeting()} {firstName}
          </h1>
          <TogetherLine />
          {nudges.received ? (
            <NudgeBubble
              nudge={nudges.received}
              onSeen={() => nudges.markSeen(nudges.received!)}
              onReply={() => {
                void nudges.markSeen(nudges.received!)
                setSigning(true)
              }}
            />
          ) : null}
          {partner ? <PartnerNews partner={partner} /> : null}
        </div>
        <div className="flex flex-none items-start">
          {partner ? (
            <button
              type="button"
              onClick={() => setSigning(true)}
              aria-label={`Clin d’œil à ${partner.profile.display_name}`}
              className="relative z-10 -mr-5 mt-3.5 flex size-11 touch-manipulation items-center justify-center rounded-pill focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span ref={partnerAvatar} className="inline-flex">
                <Avatar
                  name={partner.profile.display_name}
                  chosenInitials={partner.profile.initials}
                  emoji={partner.profile.avatar_emoji}
                  slot={partner.slot}
                  className="ring-2 ring-surface"
                />
              </span>
              {/* Un petit cœur qui bat de temps en temps : on peut toucher. */}
              <span aria-hidden="true" className="oho-hint absolute -bottom-0.5 -left-0.5 flex size-5 items-center justify-center rounded-full bg-surface text-[11px] shadow-sm">
                💗
              </span>
            </button>
          ) : null}
          <Link viewTransition to="/reglages" aria-label="Réglages" className="flex min-h-11 min-w-11 touch-manipulation items-start justify-center rounded-pill">
            <span ref={myAvatar} className="inline-flex">
              <Avatar
                name={firstName || '?'}
                chosenInitials={me?.profile.initials}
                emoji={me?.profile.avatar_emoji}
                slot={me?.slot ?? 'other'}
                size="lg"
                className="ring-2 ring-surface"
              />
            </span>
          </Link>
        </div>
      </header>

      <MilestoneCard />

      <section className="flex flex-col gap-3" aria-labelledby="outils">
        {/* L'œil de nazar au bout du filet : il regarde là où l'on touche (lot 23). */}
        <SectionTitle count={enabled.length} action={<Nazar follow className="size-7" />}>
          Outils
        </SectionTitle>
        {enabled.length === 0 ? (
          <p className="rounded-lg bg-surface-2 px-4 py-4 text-ink-2">
            Aucun outil activé pour l’espace. Les outils s’activent dans les réglages de l’espace.
          </p>
        ) : (
          <ul id="outils" className="grid grid-cols-2 gap-3">
            {enabled.map(({ key, label, path, emoji }) => (
              <li key={key}>
                <Link viewTransition
                  to={path}
                  onPointerDown={ripple}
                  className="oho-ripple flex min-h-24 flex-col justify-between gap-3 rounded-lg bg-surface-2 p-4 text-accent-ink transition-[transform,background-color] duration-150 hover:bg-card focus-visible:outline-2 focus-visible:outline-accent active:scale-[.97] active:bg-card"
                >
                  <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-md bg-accent-tint text-xl leading-none">
                    {emoji}
                  </span>
                  <span className="font-semibold text-ink">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Les outils d'abord, puis les cartes des outils (« Cette semaine », « Prochain projet »). */}
      <Suspense fallback={null}>
        {homeCards
          .filter((c) => enabled.some((t) => t.key === c.key))
          .map(({ key, Card }) => (
            <Card key={key} />
          ))}
      </Suspense>

      <MemoryCard />

      <section className="flex flex-col gap-2">
        <SectionTitle
          action={
            <Link viewTransition to="/activite" className="-mx-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-accent-ink">
              Tout voir
            </Link>
          }
        >
          Activité récente
        </SectionTitle>
        <ActivityFeed limit={5} />
      </section>

      {partner ? (
        <NudgeSheet
          open={signing}
          partnerName={partner.profile.display_name}
          onClose={() => setSigning(false)}
          onSend={async (sign, big) => {
            const result = await nudges.send(sign, big)
            if (result === 'ok' || result === 'crossed') {
              // La feuille descend, puis la fête (B1) ; une pensée croisée a sa double explosion (B8).
              window.setTimeout(() => {
                if (result === 'crossed') celebrateCrossed()
                else celebrateSign(sign, big, { partner: partnerAvatar.current, me: myAvatar.current })
              }, 220)
              setSent(signOf(sign).sent(partner.profile.display_name, big))
            }
            return result
          }}
        />
      ) : null}
      {sent ? <Toast message={sent} onDone={closeSent} duration={3000} /> : null}
    </div>
  )
}
