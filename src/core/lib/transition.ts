/**
 * Retour en arrière avec glissement (lot 21, C3) : Chrome anime le passage d'un écran à l'autre
 * (View Transitions) ; l'écran précédent revient depuis la gauche. Ailleurs, ou si le téléphone
 * demande moins d'animations, le retour est immédiat.
 */
export function backWithTransition(go: () => void) {
  const doc = document as Document & { startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> } }
  if (!doc.startViewTransition || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return go()
  const root = document.documentElement
  root.dataset.nav = 'back'
  const transition = doc.startViewTransition(
    () =>
      new Promise<void>((resolve) => {
        // L'historique change de façon asynchrone : on attend le nouvel écran (popstate + une image).
        const done = () => requestAnimationFrame(() => resolve())
        window.addEventListener('popstate', done, { once: true })
        window.setTimeout(resolve, 80)
        go()
      }),
  )
  void transition.finished.finally(() => delete root.dataset.nav)
}
