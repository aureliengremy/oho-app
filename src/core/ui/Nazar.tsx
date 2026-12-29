import { useEffect, useRef } from 'react'
import { cn } from '../lib/cn'

/** Plus loin que cette distance (en unités du dessin, sur 48), l'iris sortirait du blanc. */
const REACH = 4

/**
 * L'œil de nazar de l'icône, en petit motif : verre océan, blanc, anneau cobalt et iris bleu foncés (comme l'icône), pupille.
 * Dessiné avec les jetons, donc juste en clair comme en sombre. `blink` le fait cligner (chargement).
 * `follow` : l'iris regarde là où l'on pose ou glisse le doigt, la pupille se resserre au toucher, il revient
 * au centre quand on lâche, jette un coup d'œil de côté s'il reste seul, et cligne deux fois si on le touche
 * lui (écrans vides C7, accueil lot 23). Immobile si le téléphone demande moins d'animations.
 */
export function Nazar({ className, blink = false, follow = false }: { className?: string; blink?: boolean; follow?: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const iris = useRef<SVGGElement>(null)
  const pupil = useRef<SVGCircleElement>(null)
  const lid = useRef<SVGRectElement>(null)

  useEffect(() => {
    if (!follow || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let back = 0
    let idle = 0
    let surprise = 0
    let holding = false

    const move = (x: number, y: number, slow = false) => {
      if (!iris.current) return
      iris.current.style.transition = `transform ${slow ? '700ms cubic-bezier(.3,.7,.3,1)' : '120ms ease-out'}`
      iris.current.style.transform = `translate(${x}px, ${y}px)`
    }
    const center = () => move(0, 0, true)
    const wander = () => {
      move((Math.random() < 0.5 ? -1 : 1) * REACH, (Math.random() - 0.5) * 2, true)
      back = window.setTimeout(center, 1400)
      idle = window.setTimeout(wander, 5000 + Math.random() * 4000)
    }
    const awake = () => {
      clearTimeout(idle)
      clearTimeout(back)
      idle = window.setTimeout(wander, 6000)
    }
    const look = (cx: number, cy: number) => {
      awake()
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect()
        if (!box) return
        const dx = cx - (box.left + box.width / 2)
        const dy = cy - (box.top + box.height / 2)
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(REACH, d / 30)
        move((dx / d) * k, (dy / d) * k)
      })
    }
    const down = (e: PointerEvent) => {
      holding = true
      look(e.clientX, e.clientY)
      // Surprise : la pupille se resserre un instant.
      pupil.current?.setAttribute('r', '4.6')
      clearTimeout(surprise)
      surprise = window.setTimeout(() => pupil.current?.setAttribute('r', '6'), 260)
    }
    const pointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || holding) look(e.clientX, e.clientY)
    }
    // Pendant un défilement, le navigateur coupe les événements « pointer » : on suit le doigt par « touch ».
    const touchMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (t) look(t.clientX, t.clientY)
    }
    const up = () => {
      holding = false
      clearTimeout(back)
      back = window.setTimeout(center, 1600)
    }

    idle = window.setTimeout(wander, 4000)
    window.addEventListener('pointerdown', down, { passive: true })
    window.addEventListener('pointermove', pointerMove, { passive: true })
    window.addEventListener('touchmove', touchMove, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    window.addEventListener('pointercancel', up, { passive: true })
    window.addEventListener('touchend', up, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(back)
      clearTimeout(idle)
      clearTimeout(surprise)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('touchmove', touchMove)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('touchend', up)
    }
  }, [follow])

  /** Toucher l'œil lui-même : deux clignements. */
  const wink = () => {
    if (!follow || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    lid.current?.animate?.(
      [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }],
      { duration: 340, easing: 'ease-in-out' },
    )
  }

  return (
    <svg ref={svg} viewBox="0 0 48 48" className={cn('flex-none', className)} aria-hidden="true" onPointerDown={follow ? wink : undefined}>
      <circle cx="24" cy="24" r="23" fill="var(--nazar-ring)" />
      <circle cx="24" cy="24" r="14.5" fill="var(--surface)" />
      <g ref={iris} style={{ transition: 'transform 120ms ease-out' }}>
        <circle cx="24" cy="24" r="10.5" fill="var(--nazar-iris)" />
        <circle ref={pupil} cx="24" cy="24" r="6" fill="var(--ink)" style={{ transition: 'r 220ms ease-out' }} />
        <circle cx="21.2" cy="21.2" r="1.6" fill="var(--surface)" opacity="0.7" />
      </g>
      {blink || follow ? <rect ref={lid} x="8" y="8" width="32" height="32" rx="16" fill="var(--nazar-ring)" className="oho-blink" /> : null}
    </svg>
  )
}
