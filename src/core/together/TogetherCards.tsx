import { useEffect, useState } from 'react'
import { confettiShower } from '../celebrate/fx'
import { Link } from 'react-router'
import { useHousehold } from '../household/useHousehold'
import { isoDay } from '../lib/day'
import { milestone, togetherFor } from './together'

/** Sous la salutation, discrète : « Ensemble depuis 2 ans et 7 mois ». */
export function TogetherLine() {
  const { household } = useHousehold()
  const since = household.together_since
  const text = since ? togetherFor(since, isoDay()) : null
  if (!text) return null
  return <p className="text-sm text-ink-3">Ensemble depuis {text}</p>
}

const hiddenKey = (householdId: string, day: string) => `oho:fete-masquee:${householdId}:${day}`

/** Les jours de jalon, en tête de l'accueil : « 1 000 jours ensemble ». Masquable pour soi, pour la journée. */
export function MilestoneCard() {
  const { household, activations } = useHousehold()
  const today = isoDay()
  const [hidden, setHidden] = useState(() => localStorage.getItem(hiddenKey(household.id, today)) === '1')
  const label = milestone(household.together_since, today)
  // Le jour J, une pluie de confettis tombe une fois (C9).
  useEffect(() => {
    if (!label || hidden) return
    const key = `oho:fete-confettis:${household.id}:${today}`
    if (localStorage.getItem(key) === '1') return
    localStorage.setItem(key, '1')
    const t = window.setTimeout(confettiShower, 500)
    return () => window.clearTimeout(t)
  }, [label, hidden, household.id, today])
  if (!label || hidden) return null
  const trips = activations.some((a) => a.tool_key === 'trips' && a.enabled)

  return (
    <section aria-labelledby="fete" className="oho-toast flex flex-col gap-3 rounded-lg bg-accent-tint px-4 py-4 text-accent-ink">
      <p className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase">Jour de fête</p>
      <h2 id="fete" className="font-display text-2xl font-semibold">
        <span aria-hidden="true">🎉 </span>
        {label} ensemble
      </h2>
      <div className="flex flex-wrap gap-2">
        {trips ? (
          <Link viewTransition to="/projets?statut=done" className="inline-flex min-h-11 items-center rounded-pill bg-accent-ink px-4 text-sm font-semibold text-surface">
            Revoir nos souvenirs
          </Link>
        ) : null}
        <button
          type="button"
          onClick={() => {
            localStorage.setItem(hiddenKey(household.id, today), '1')
            setHidden(true)
          }}
          className="min-h-11 rounded-pill px-4 text-sm font-semibold hover:bg-surface/40"
        >
          Masquer
        </button>
      </div>
    </section>
  )
}
