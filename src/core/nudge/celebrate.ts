import { confetti, fxLayer, glow, particle, pop, prefersLessMotion, radial, rain, ring, rise, toward, twinkle } from '../celebrate/fx'
import { signOf, type SignKey } from './signs'

/** Le duo d'avatars de l'accueil, qui réagit pendant la fête (B5). */
export interface Duo {
  partner: HTMLElement | null
  me: HTMLElement | null
}

const HEARTS = ['❤️', '💖', '💗', '💕', '💞', '💓']
const T = 'translate(-50%,-50%) '

function vibrate(pattern: readonly number[], big: boolean) {
  try {
    navigator.vibrate?.(big ? pattern.map((v) => Math.round(v * 1.6)) : [...pattern])
  } catch {
    // Certains navigateurs refusent sans geste récent : la fête continue sans vibrer.
  }
}

function center(el: HTMLElement | null) {
  if (!el) return { x: window.innerWidth - 48, y: 56 }
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/** Les avatars : ils se serrent (câlin), sautillent (j'arrive) ou battent comme un cœur. */
export function reactDuo(duo: Duo, mode: 'hug' | 'hop' | 'beat') {
  if (prefersLessMotion()) return
  const { partner, me } = duo
  if (!partner || !me || typeof partner.animate !== 'function') return
  if (mode === 'hug') {
    partner.animate([{ transform: 'none' }, { transform: 'translateX(8px) rotate(8deg) scale(1.1)', offset: 0.3 }, { transform: 'translateX(8px) rotate(8deg) scale(1.1)', offset: 0.7 }, { transform: 'none' }], { duration: 1200, easing: 'ease-in-out' })
    me.animate([{ transform: 'none' }, { transform: 'translateX(-4px) rotate(-6deg) scale(1.05)', offset: 0.3 }, { transform: 'translateX(-4px) rotate(-6deg) scale(1.05)', offset: 0.7 }, { transform: 'none' }], { duration: 1200, easing: 'ease-in-out' })
  } else if (mode === 'hop') {
    partner.animate([{ transform: 'none' }, { transform: 'translateY(-8px)' }, { transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }], { duration: 700, easing: 'ease-out' })
  } else {
    ;[partner, me].forEach((el, i) =>
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.2 }, { transform: 'scale(.95)', offset: 0.4 }, { transform: 'scale(1.12)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 900, delay: i * 80 }),
    )
  }
}

/** La fête à l'envoi d'un signe (B1), en XXL après un appui long (B4). */
export function celebrateSign(key: SignKey, big: boolean, duo: Duo = { partner: null, me: null }) {
  const sign = signOf(key)
  vibrate(sign.vibrate, big)
  const layer = fxLayer()
  const w = window.innerWidth
  const h = window.innerHeight
  const cx = w / 2
  const cy = h * 0.46
  const size = big ? 110 : 84
  const m = big ? 2 : 1
  if (prefersLessMotion()) {
    pop(layer, cx, cy, sign.emoji, 70, 900)
    return
  }
  switch (key) {
    case 'hug':
      glow(layer, 'radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--love) 22%, transparent), transparent 60%)', 1500)
      ring(layer, cx, cy)
      ring(layer, cx, cy, 140)
      if (big) ring(layer, cx, cy, 280)
      pop(layer, cx, cy, '🤗', size)
      radial(layer, cx, cy, 30 * m, HEARTS, { max: big ? 260 : 190, s1: big ? 40 : 30 })
      reactDuo(duo, 'hug')
      break
    case 'thinking':
      pop(layer, cx, cy, '💭', size, 1600)
      rise(layer, cx, cy + 80, 14 * m, 'bubble')
      rise(layer, cx, cy + 60, 10 * m, ['💗', '💕', '💭'])
      reactDuo(duo, 'beat')
      break
    case 'good_day':
      glow(layer, 'radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--sun) 30%, transparent), transparent 62%)', 1800)
      particle(
        layer,
        '',
        cx,
        cy,
        [
          { transform: `${T}scale(.2) rotate(0)`, opacity: 0 },
          { transform: `${T}scale(1) rotate(40deg)`, opacity: 1, offset: 0.3 },
          { transform: `${T}scale(1.05) rotate(110deg)`, opacity: 1, offset: 0.75 },
          { transform: `${T}scale(1.2) rotate(150deg)`, opacity: 0 },
        ],
        { duration: 1900, className: 'oho-fx-rays', easing: 'ease-out' },
      )
      pop(layer, cx, cy, '☀️', size, 1700)
      radial(layer, cx, cy, 18 * m, ['✨', '⭐', '🌼', '✨'], { gravity: 20, min: 90, max: 200, s0: 12, s1: 22, spread: 300 })
      reactDuo(duo, 'beat')
      break
    case 'coming':
      for (let i = 0; i < m; i++) {
        const delay = i * 350
        const y = cy + i * 60
        particle(layer, '🏃', -40, y, [{ transform: `${T}translateX(0) scaleX(-1)` }, { transform: `${T}translateX(${w + 80}px) scaleX(-1)` }], { duration: 1300, delay, size: size * 0.75, easing: 'cubic-bezier(.5,0,.5,1)' })
        for (let j = 0; j < 10; j++) {
          particle(layer, '💨', (w + 80) * (j / 10) - 30, y + 18, [{ transform: `${T}scale(.2)`, opacity: 0 }, { transform: `${T}scale(1)`, opacity: 0.9, offset: 0.3 }, { transform: `${T}translate(-30px,-10px) scale(1.4)`, opacity: 0 }], { duration: 700, delay: delay + 130 * j + 80, size: 18, easing: 'ease-out' })
        }
      }
      reactDuo(duo, 'hop')
      break
    case 'kiss': {
      const target = center(duo.partner)
      pop(layer, cx, cy, '😘', size, 1200)
      toward(layer, cx, cy, target.x, target.y, 7 * m, ['💋', '💋', '💗', '😘'])
      window.setTimeout(() => reactDuo(duo, 'beat'), 900)
      break
    }
    case 'miss':
      pop(layer, cx, cy, '🥺', size, 1700)
      rain(layer, w, h, 22 * m, ['💙', '🩵', '💙', '💧'], 1000)
      reactDuo(duo, 'beat')
      break
    case 'night':
      glow(layer, 'var(--night)', 2600)
      particle(
        layer,
        '🌙',
        cx,
        -40,
        [
          { transform: `${T}translateY(0) rotate(-20deg)`, opacity: 0 },
          { transform: `${T}translateY(${cy * 0.7 + 40}px) rotate(0)`, opacity: 1, offset: 0.4 },
          { transform: `${T}translateY(${cy * 0.7 + 40}px) rotate(8deg)`, opacity: 1, offset: 0.8 },
          { transform: `${T}translateY(${cy * 0.7 + 60}px)`, opacity: 0 },
        ],
        { duration: 2500, size, easing: 'cubic-bezier(.2,.8,.3,1)' },
      )
      twinkle(layer, w, h, 22 * m, ['⭐', '✨', '✦', '⭐'])
      reactDuo(duo, 'beat')
      break
    case 'courage':
      confetti(layer, cx * 0.5, h - 20, 26 * m, { up: true })
      confetti(layer, cx * 1.5, h - 20, 26 * m, { up: true, spread: 350 })
      window.setTimeout(() => {
        pop(layer, cx, cy, '💪', size, 1300)
        radial(layer, cx, cy, 12 * m, ['⚡', '⭐', '🔥'], { gravity: 40, s0: 14, s1: 24 })
      }, 250)
      reactDuo(duo, 'beat')
      break
  }
}

/** À la réception (B7) : quelques cœurs s'envolent derrière la bulle, l'emoji bat dans la bulle (CSS). */
export function celebrateReceived(bubble: HTMLElement | null) {
  if (!bubble || prefersLessMotion()) return
  const r = bubble.getBoundingClientRect()
  rise(fxLayer(), r.left + 40, r.top + 20, 9, ['💗', '💕', '❤️'], 700)
}

/** Pensée croisée (B8) : deux gerbes qui se rejoignent au milieu, puis le message. */
export function celebrateCrossed(): void {
  const layer = fxLayer()
  const w = window.innerWidth
  const h = window.innerHeight
  const msg = () => {
    const el = document.createElement('span')
    el.className = 'oho-fx-message'
    el.textContent = 'Vous pensiez l’un à l’autre en même temps 💞'
    el.style.left = '50%'
    el.style.top = '44%'
    layer.appendChild(el)
    if (typeof el.animate !== 'function') return window.setTimeout(() => el.remove(), 3000)
    el.animate(
      [
        { transform: `${T}scale(.6)`, opacity: 0 },
        { transform: `${T}scale(1.05)`, opacity: 1, offset: 0.12 },
        { transform: `${T}scale(1)`, opacity: 1, offset: 0.85 },
        { transform: `${T}scale(1)`, opacity: 0 },
      ],
      { duration: prefersLessMotion() ? 3000 : 3400, fill: 'both' },
    ).onfinish = () => el.remove()
  }
  if (prefersLessMotion()) return void msg()
  toward(layer, 40, 60, w / 2, h * 0.45, 8, ['💭', '💗'])
  toward(layer, w - 40, 60, w / 2, h * 0.45, 8, ['🤗', '❤️'])
  window.setTimeout(() => {
    ring(layer, w / 2, h * 0.45)
    ring(layer, w / 2, h * 0.45, 150, 'var(--accent)')
    radial(layer, w / 2, h * 0.45, 34, [...HEARTS, '✨'], { max: 220 })
    msg()
  }, 1300)
}
