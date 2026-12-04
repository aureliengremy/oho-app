import { useRef, type MouseEvent, type PointerEvent } from 'react'

/**
 * Appui long (500 ms) sur un élément qui garde son toucher simple (un lien, par exemple) :
 * le clic qui suit un appui long est annulé. Le menu contextuel (clic droit, appui long
 * d'Android) déclenche aussi l'action.
 */
export function useLongPress(onLongPress: () => void, delay = 500) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
  }
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return
      fired.current = false
      clear()
      timer.current = window.setTimeout(() => {
        fired.current = true
        navigator.vibrate?.(10)
        onLongPress()
      }, delay)
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault()
      clear()
      if (!fired.current) {
        fired.current = true
        onLongPress()
      }
    },
    onClickCapture: (e: MouseEvent) => {
      if (fired.current) {
        e.preventDefault()
        e.stopPropagation()
        fired.current = false
      }
    },
  }
}
