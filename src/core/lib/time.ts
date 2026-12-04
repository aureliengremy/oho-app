const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto', style: 'short' })

/** « il y a 2 min », « hier »… pour le fil d'activité. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 45) return 'à l’instant'
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour')
  if (abs < 7 * 86400) return rtf.format(Math.round(seconds / 86400), 'day')
  return new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })
}

/** Bonjour le jour, Bonsoir à partir de 18 h et la nuit. */
export function greeting(date: Date = new Date()): string {
  const hour = date.getHours()
  return hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour'
}

/** Clé du jour local (« 2026-12-04 ») pour regrouper le fil d'activité par jour. */
export function localDayKey(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Intertitre du journal : « Aujourd’hui », « Hier », puis « mar. 2 déc. ». */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const key = localDayKey(iso)
  if (key === localDayKey(now.toISOString())) return 'Aujourd’hui'
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (key === localDayKey(yesterday.toISOString())) return 'Hier'
  return new Date(iso).toLocaleDateString('fr-CA', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Heure exacte du journal (« 14 h 05 »), « à l’instant » sous la minute. */
export function clockTime(iso: string, now: Date = new Date()): string {
  if (Math.abs(now.getTime() - new Date(iso).getTime()) < 60_000) return 'à l’instant'
  return new Date(iso).toLocaleTimeString('fr-CA', { hour: 'numeric', minute: '2-digit' })
}
