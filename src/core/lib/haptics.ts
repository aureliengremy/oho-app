/**
 * Vibrations légères (lot 21, C10) : un tapotement quand on coche, quand le « tirer pour actualiser »
 * est prêt, quand une feuille s'ouvre ; un rythme propre à chaque clin d'œil. Android seulement (l'iPhone
 * ne laisse pas les apps web vibrer) ; on les coupe dans les Réglages, pour ce téléphone.
 */
export const VIBRATIONS_KEY = 'oho:vibrations'

export function vibrationsOn(): boolean {
  try {
    return localStorage.getItem(VIBRATIONS_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setVibrations(on: boolean) {
  try {
    if (on) localStorage.removeItem(VIBRATIONS_KEY)
    else localStorage.setItem(VIBRATIONS_KEY, 'off')
  } catch {
    // Stockage indisponible : le réglage ne tient que pour cette page.
  }
}

/** Vibre si le téléphone sait le faire et que les vibrations ne sont pas coupées. */
export function haptic(pattern: number | readonly number[] = 10) {
  if (!vibrationsOn() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern])
  } catch {
    // Sans geste récent, certains navigateurs refusent : rien de grave.
  }
}
