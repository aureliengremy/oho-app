import { lazy, Suspense, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ActivityFeed } from '@/core/household/ActivityFeed'
import { useHousehold } from '@/core/household/useHousehold'
import { greeting } from '@/core/lib/time'
import { Avatar } from '@/core/ui/Avatar'
import { ripple } from '@/core/ui/ripple'
import { PartnerNews } from '@/core/household/PartnerNews'
import { MemoryCard } from '@/core/memories/MemoryCard'
import { activeTools, tools } from '@/tools/registry'

// Les cartes d'accueil des outils (« Prochain voyage »…), chargées à la demande une fois pour toutes.
const homeCards = tools.flatMap((t) => (t.homeCard ? [{ key: t.key, Card: lazy(t.homeCard) }] : []))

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
          {partner ? <PartnerNews partner={partner} /> : null}
        </div>
        <Link
          to="/reglages"
          className="flex min-h-11 items-start justify-center rounded-pill"
          aria-label="Réglages"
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

      {/* Les outils d'abord, puis les cartes des outils (« Cette semaine », « Prochain voyage »). */}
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
    </div>
  )
}
