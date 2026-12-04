import { useState } from 'react'
import { Heart } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useClient } from '@/core/client'
import { useHousehold } from '@/core/household/useHousehold'
import { isoDay } from '@/core/lib/day'
import { togetherFor } from '@/core/together/together'
import { Button } from '@/core/ui/Button'
import { Field } from '@/core/ui/Field'

/** « Notre histoire » : la date du début, commune à l'espace, et l'aperçu de la ligne d'accueil. */
export function StorySection() {
  const client = useClient()
  const queryClient = useQueryClient()
  const { household } = useHousehold()
  const saved = household.together_since ?? ''
  const [value, setValue] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const today = isoDay()
  const preview = value && value <= today ? togetherFor(value, today) : null

  const save = async (next: string | null) => {
    if ((next ?? '') === saved) return
    if (next && next > today) {
      setProblem('La date ne peut pas être dans le futur.')
      return
    }
    setBusy(true)
    setProblem(null)
    const { error } = await client.from('household').update({ together_since: next }).eq('id', household.id)
    if (error) setProblem('La date n’a pas été enregistrée. Vérifie la connexion puis réessaie.')
    await queryClient.invalidateQueries({ queryKey: ['household'] })
    setBusy(false)
  }

  return (
    <section aria-labelledby="histoire-title" className="flex flex-col gap-3">
      <h2 id="histoire-title" className="font-mono text-xs tracking-[var(--ls-eyebrow)] uppercase text-ink-3">
        Notre histoire
      </h2>
      <Field
        label="Ensemble depuis le"
        type="date"
        max={today}
        value={value}
        disabled={busy}
        onChange={(e) => setValue(e.target.value)}
      />
      {preview ? (
        <p className="flex items-center gap-2 rounded-lg bg-surface-2 px-4 py-3 text-sm text-ink-2">
          <Heart size={16} aria-hidden="true" className="flex-none text-accent-ink" />
          <span>
            Sur l’accueil : <b className="font-semibold text-ink">Ensemble depuis {preview}</b>. Les grands jours (100 jours, chaque année…) ont leur carte.
          </span>
        </p>
      ) : (
        <p className="text-sm text-ink-3">Une date pour vous deux : l’un la saisit, l’autre la voit. Vide, rien ne s’affiche.</p>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => save(value || null)} disabled={busy || value === saved}>
          Enregistrer
        </Button>
        {saved ? (
          <Button
            variant="ghost"
            onClick={() => {
              setValue('')
              void save(null)
            }}
            disabled={busy}
          >
            Effacer
          </Button>
        ) : null}
      </div>
      {problem ? (
        <p role="alert" className="rounded-md bg-bad-tint px-4 py-2 text-sm text-bad">
          {problem}
        </p>
      ) : null}
    </section>
  )
}
