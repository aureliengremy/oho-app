import { lazy, Suspense, useCallback, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ActivityFeed } from '@/core/household/ActivityFeed'
import { useHousehold } from '@/core/household/useHousehold'
import { greeting } from '@/core/lib/time'
import { Avatar } from '@/core/ui/Avatar'
import { ripple } from '@/core/ui/ripple'
import { PartnerNews } from '@/core/household/PartnerNews'
import { MemoryCard } from '@/core/memories/MemoryCard'
import { NudgeBubble } from '@/core/nudge/NudgeBubble'
import { NudgeSheet } from '@/core/nudge/NudgeSheet'
import { useNudges } from '@/core/nudge/useNudges'
import { MilestoneCard, TogetherLine } from '@/core/together/TogetherCards'
import { Toast } from '@/core/ui/Toast'
import { useLongPress } from '@/core/ui/useLongPress'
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

export function HomeScreen() {
  const { household, activations, me, members } = useHousehold()
  const enabled = activeTools(activations)
  const firstName = me?.profile.display_name ?? ''
  const partner = members.find((m) => m.profile.id !== me?.profile.id)
  const nudges = useNudges()
  const [signing, setSigning] = useState(false)
  const [sent, setSent] = useState<string | null>(null)
  const closeSent = useCallback(() => setSent(null), [setSent])
  // Appui long sur le duo d'avatars : un clin d'œil ; le toucher simple garde les Réglages.
  const longPress = useLongPress(() => partner && setSigning(true))

  return (
    <div className="flex flex-col gap-8 px-5 pt-[max(16px,env(safe-area-inset-top))] pb-8">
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
        {partner ? (
          // Pour le clavier et les lecteurs d'écran, l'appui long a son bouton (visible au focus).
          <button
            type="button"
            onClick={() => setSigning(true)}
            className="sr-only focus:not-sr-only focus:min-h-11 focus:rounded-pill focus:bg-surface-2 focus:px-3 focus:text-sm focus:font-semibold focus:text-accent-ink"
          >
            Clin d’œil à {partner.profile.display_name}
          </button>
        ) : null}
        <Link
          to="/reglages"
          className="flex min-h-11 touch-manipulation items-start justify-center rounded-pill select-none [-webkit-touch-callout:none]"
          aria-label="Réglages"
          {...longPress}
        >
          {/* Le duo : l'autre glisse derrière son propre avatar. */}
          {partner ? (
            <Avatar
              name={partner.profile.display_name}
              chosenInitials={partner.profile.initials}
              emoji={partner.profile.avatar_emoji}
              slot={partner.slot}
              className="relative z-10 -mr-3.5 mt-6 ring-2 ring-surface"
            />
          ) : null}
          <Avatar
            name={firstName || '?'}
            chosenInitials={me?.profile.initials}
            emoji={me?.profile.avatar_emoji}
            slot={me?.slot ?? 'other'}
            size="lg"
            className="ring-2 ring-surface"
          />
        </Link>
      </header>

      <MilestoneCard />

      <section className="flex flex-col gap-3" aria-labelledby="outils">
        <SectionTitle count={enabled.length}>Outils</SectionTitle>
        {enabled.length === 0 ? (
          <p className="rounded-lg bg-surface-2 px-4 py-4 text-ink-2">
            Aucun outil activé pour l’espace. Les outils s’activent dans les réglages de l’espace.
          </p>
        ) : (
          <ul id="outils" className="grid grid-cols-2 gap-3">
            {enabled.map(({ key, label, path, icon: Icon }) => (
              <li key={key}>
                <Link
                  to={path}
                  onPointerDown={ripple}
                  className="oho-ripple flex min-h-24 flex-col justify-between gap-3 rounded-lg bg-surface-2 p-4 text-accent-ink transition-[transform,background-color] duration-150 hover:bg-card focus-visible:outline-2 focus-visible:outline-accent active:scale-[.97] active:bg-card"
                >
                  <span className="flex size-9 items-center justify-center rounded-md bg-accent-tint text-accent-ink">
                    <Icon size={20} aria-hidden="true" />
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
            <Link to="/activite" className="-mx-2 inline-flex min-h-11 items-center px-2 text-sm font-semibold text-accent-ink">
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
          onSend={async (sign) => {
            const result = await nudges.send(sign)
            if (result === 'ok') setSent(`Clin d’œil envoyé à ${partner.profile.display_name}`)
            return result
          }}
        />
      ) : null}
      {sent ? <Toast message={sent} onDone={closeSent} duration={3000} /> : null}
    </div>
  )
}
