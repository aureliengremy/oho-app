/**
 * Petit moteur de célébrations (lot 21) : des emojis et des confettis qui volent une à deux secondes
 * sur un calque plein écran, puis disparaissent. Web Animations API seulement (transform et opacity),
 * aucune bibliothèque. Si le téléphone demande moins d'animations, rien ne vole : le signe grossit une fois.
 */

const T = 'translate(-50%,-50%) '

export const prefersLessMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]

/** Le calque des effets, posé une fois sur la page, au-dessus de tout et sans capter le toucher. */
export function fxLayer(): HTMLElement {
  let layer = document.getElementById('oho-fx')
  if (!layer) {
    layer = document.createElement('div')
    layer.id = 'oho-fx'
    layer.className = 'oho-fx'
    layer.setAttribute('aria-hidden', 'true')
    document.body.appendChild(layer)
  }
  return layer
}

interface PartOptions {
  duration: number
  delay?: number
  easing?: string
  size?: number
  className?: string
  style?: Partial<CSSStyleDeclaration>
}

/** Une particule : un emoji (ou une forme vide stylée) qui suit ses images clés puis s'efface. */
export function particle(layer: HTMLElement, content: string, x: number, y: number, keyframes: Keyframe[], o: PartOptions) {
  const el = document.createElement('span')
  el.textContent = content
  if (o.className) el.className = o.className
  if (o.size) el.style.fontSize = `${o.size}px`
  if (o.style) Object.assign(el.style, o.style)
  el.style.left = `${x}px`
  el.style.top = `${y}px`
  layer.appendChild(el)
  if (typeof el.animate !== 'function') {
    el.remove()
    return el
  }
  const animation = el.animate(keyframes, { duration: o.duration, delay: o.delay ?? 0, easing: o.easing ?? 'cubic-bezier(.15,.7,.3,1)', fill: 'both' })
  animation.onfinish = () => el.remove()
  animation.oncancel = () => el.remove()
  return el
}

/** Le signe au centre : il grossit, rebondit, puis s'évapore. */
export function pop(layer: HTMLElement, x: number, y: number, emoji: string, size = 84, duration = 1300) {
  particle(
    layer,
    emoji,
    x,
    y,
    [
      { transform: `${T}scale(0)`, opacity: 0 },
      { transform: `${T}scale(1.35)`, opacity: 1, offset: 0.25 },
      { transform: `${T}scale(.95)`, offset: 0.4 },
      { transform: `${T}scale(1.05)`, opacity: 1, offset: 0.75 },
      { transform: `${T}scale(1.4)`, opacity: 0 },
    ],
    { duration, size, easing: 'ease-out' },
  )
}

/** Une explosion : les emojis partent dans toutes les directions et retombent. */
export function radial(
  layer: HTMLElement,
  x: number,
  y: number,
  count: number,
  emojis: readonly string[],
  o: { min?: number; max?: number; gravity?: number; s0?: number; s1?: number; spread?: number } = {},
) {
  for (let i = 0; i < count; i++) {
    const angle = rnd(0, Math.PI * 2)
    const speed = rnd(o.min ?? 70, o.max ?? 190)
    const dx = Math.cos(angle) * speed
    const dy = Math.sin(angle) * speed
    const g = o.gravity ?? 90
    const r = rnd(-60, 60)
    particle(
      layer,
      pick(emojis),
      x,
      y,
      [
        { transform: `${T}translate(0,0) scale(.2)`, opacity: 0 },
        { transform: `${T}translate(${dx * 0.25}px,${dy * 0.25}px) scale(1.15) rotate(${r * 0.3}deg)`, opacity: 1, offset: 0.15 },
        { transform: `${T}translate(${dx}px,${dy + g * 0.4}px) rotate(${r}deg)`, opacity: 1, offset: 0.6 },
        { transform: `${T}translate(${dx * 1.1}px,${dy + g}px) scale(.8) rotate(${r * 1.3}deg)`, opacity: 0 },
      ],
      { duration: rnd(1100, 1700), delay: rnd(0, o.spread ?? 120), size: rnd(o.s0 ?? 16, o.s1 ?? 30) },
    )
  }
}

/** Une onde de choc. */
export function ring(layer: HTMLElement, x: number, y: number, delay = 0, color = 'var(--love)') {
  particle(layer, '', x, y, [{ transform: `${T}scale(.2)`, opacity: 0.9 }, { transform: `${T}scale(7)`, opacity: 0 }], {
    duration: 700,
    delay,
    className: 'oho-fx-ring',
    style: { borderColor: color },
    easing: 'cubic-bezier(.1,.6,.3,1)',
  })
}

/** Un voile de couleur sur tout l'écran, le temps de la fête. */
export function glow(layer: HTMLElement, background: string, duration = 1600) {
  const el = document.createElement('div')
  el.className = 'oho-fx-glow'
  el.style.background = background
  layer.appendChild(el)
  if (typeof el.animate !== 'function') return el.remove()
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration, easing: 'ease-in-out' }).onfinish = () => el.remove()
}

const CONFETTI = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--love)', 'var(--c-sante)']

/** Des confettis, en gerbe vers le haut (`up`) ou dans toutes les directions. */
export function confetti(layer: HTMLElement, x: number, y: number, count: number, o: { up?: boolean; spread?: number } = {}) {
  for (let i = 0; i < count; i++) {
    const angle = o.up ? rnd(-Math.PI * 0.85, -Math.PI * 0.15) : rnd(0, Math.PI * 2)
    const speed = rnd(120, 300)
    const dx = Math.cos(angle) * speed
    const dy = Math.sin(angle) * speed
    const r = rnd(200, 720)
    const round = Math.random() < 0.4
    particle(
      layer,
      '',
      x,
      y,
      [
        { transform: `${T}translate(0,0) rotate(0)`, opacity: 1 },
        { transform: `${T}translate(${dx}px,${dy}px) rotate(${r * 0.5}deg)`, opacity: 1, offset: 0.45 },
        { transform: `${T}translate(${dx * 1.2}px,${dy + 340}px) rotate(${r}deg)`, opacity: 0 },
      ],
      {
        duration: rnd(1500, 2300),
        delay: rnd(0, o.spread ?? 150),
        className: 'oho-fx-confetti',
        style: { background: pick(CONFETTI), ...(round ? { borderRadius: '50%', width: '8px', height: '8px' } : {}) },
        easing: 'cubic-bezier(.2,.6,.4,1)',
      },
    )
  }
}

/** Une pluie douce qui tombe du haut de l'écran. */
export function rain(layer: HTMLElement, width: number, height: number, count: number, emojis: readonly string[], spread = 900) {
  for (let i = 0; i < count; i++) {
    const sway = rnd(-30, 30)
    particle(
      layer,
      pick(emojis),
      rnd(10, width - 10),
      -30,
      [
        { transform: `${T}translate(0,0)`, opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { transform: `${T}translate(${sway}px,${height * 0.5}px) rotate(${sway}deg)`, offset: 0.5 },
        { transform: `${T}translate(${-sway}px,${height + 40}px)`, opacity: 0.2 },
      ],
      { duration: rnd(1800, 2600), delay: rnd(0, spread), size: rnd(16, 26), easing: 'ease-in' },
    )
  }
}

/** Des bulles ou des emojis qui montent en se balançant. */
export function rise(layer: HTMLElement, x: number, y: number, count: number, emojis: readonly string[] | 'bubble', spread = 500) {
  for (let i = 0; i < count; i++) {
    const sway = rnd(-40, 40)
    const up = rnd(220, 400)
    const bubble = emojis === 'bubble'
    const size = rnd(10, 28)
    particle(
      layer,
      bubble ? '' : pick(emojis),
      x + rnd(-60, 60),
      y + rnd(-10, 30),
      [
        { transform: `${T}translate(0,0) scale(.3)`, opacity: 0 },
        { transform: `${T}translate(${sway}px,${-up * 0.3}px) scale(1)`, opacity: 1, offset: 0.25 },
        { transform: `${T}translate(${-sway}px,${-up * 0.7}px)`, opacity: 0.9, offset: 0.65 },
        { transform: `${T}translate(${sway * 0.5}px,${-up}px) scale(1.1)`, opacity: 0 },
      ],
      {
        duration: rnd(1600, 2400),
        delay: rnd(0, spread),
        size: bubble ? undefined : rnd(14, 24),
        className: bubble ? 'oho-fx-bubble' : undefined,
        style: bubble ? { width: `${size}px`, height: `${size}px` } : undefined,
        easing: 'ease-out',
      },
    )
  }
}

/** Des étoiles qui scintillent un peu partout dans le haut de l'écran. */
export function twinkle(layer: HTMLElement, width: number, height: number, count: number, emojis: readonly string[]) {
  for (let i = 0; i < count; i++) {
    particle(
      layer,
      pick(emojis),
      rnd(15, width - 15),
      rnd(15, height * 0.65),
      [
        { transform: `${T}scale(0)`, opacity: 0 },
        { transform: `${T}scale(1.2) rotate(20deg)`, opacity: 1, offset: 0.3 },
        { transform: `${T}scale(.7)`, opacity: 0.6, offset: 0.55 },
        { transform: `${T}scale(1) rotate(-10deg)`, opacity: 1, offset: 0.75 },
        { transform: `${T}scale(0)`, opacity: 0 },
      ],
      { duration: rnd(1300, 2000), delay: rnd(0, 900), size: rnd(10, 22), easing: 'ease-in-out' },
    )
  }
}

/** Des emojis soufflés en arc d'un point vers un autre (un bisou vers l'avatar de l'autre). */
export function toward(layer: HTMLElement, x: number, y: number, tx: number, ty: number, count: number, emojis: readonly string[]) {
  for (let i = 0; i < count; i++) {
    const dx = tx - x + rnd(-20, 20)
    const dy = ty - y + rnd(-10, 10)
    const bend = rnd(-90, 90)
    particle(
      layer,
      pick(emojis),
      x + rnd(-20, 20),
      y,
      [
        { transform: `${T}translate(0,0) scale(.4)`, opacity: 0 },
        { transform: `${T}translate(${dx * 0.4 + bend}px,${dy * 0.3}px) scale(1.2) rotate(-15deg)`, opacity: 1, offset: 0.4 },
        { transform: `${T}translate(${dx * 0.85 + bend * 0.3}px,${dy * 0.85}px) scale(.9) rotate(10deg)`, opacity: 1, offset: 0.8 },
        { transform: `${T}translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 },
      ],
      { duration: rnd(1100, 1500), delay: i * 110, size: rnd(20, 30), easing: 'cubic-bezier(.3,.1,.3,1)' },
    )
  }
}

/** Une pluie de confettis depuis le haut, pour les jours spéciaux et « Tout y est ! ». */
export function confettiShower() {
  if (prefersLessMotion()) return
  const layer = fxLayer()
  const w = window.innerWidth
  confetti(layer, w * 0.2, -10, 22)
  confetti(layer, w * 0.8, -10, 22, { spread: 300 })
}

/**
 * Une copie de `from` saute en arc jusqu'à la cible (une icône d'onglet, par sélecteur), qui fait « pop » à
 * l'arrivée : on voit où est parti ce qu'on vient d'ajouter (C5).
 */
export function flyTo(from: Element | null | undefined, targetSelector: string) {
  const target = document.querySelector<HTMLElement>(targetSelector)
  if (!from || !target || prefersLessMotion() || typeof target.animate !== 'function') return
  const a = from.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  const clone = from.cloneNode(true) as HTMLElement
  Object.assign(clone.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: '0', zIndex: '60', pointerEvents: 'none' })
  clone.setAttribute('aria-hidden', 'true')
  fxLayer().appendChild(clone)
  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  clone.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) scale(.7) rotate(-8deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(6deg)`, opacity: 0.6 },
    ],
    { duration: 650, easing: 'cubic-bezier(.4,0,.6,1)' },
  ).onfinish = () => {
    clone.remove()
    target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.3,1.4)' })
  }
}
