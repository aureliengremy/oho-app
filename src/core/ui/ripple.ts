import type { PointerEvent } from 'react'

/**
 * Onde au point de contact : à appeler au `pointerdown` d'un élément qui porte la classe
 * `oho-ripple`. L'onde se retire seule à la fin de son animation (masquée si mouvement réduit).
 */
export function ripple(e: PointerEvent<HTMLElement>) {
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  const wave = document.createElement('span')
  wave.className = 'oho-ripple-wave'
  wave.style.left = `${e.clientX - rect.left}px`
  wave.style.top = `${e.clientY - rect.top}px`
  wave.setAttribute('aria-hidden', 'true')
  wave.addEventListener('animationend', () => wave.remove())
  el.appendChild(wave)
}
