import { useSearchParams } from 'react-router'
import { isoDay } from '@/core/lib/day'
import { monthOf } from './model'

/** Le mois affiché d'un carnet hors voyage : `?mois=2026-11`, sinon le mois en cours. */
export function useMonth(): [string, string] {
  const [params] = useSearchParams()
  const current = monthOf(isoDay())
  const asked = params.get('mois')
  const month = asked && /^\d{4}-\d{2}$/.test(asked) && asked <= current ? asked : current
  return [month, current]
}
