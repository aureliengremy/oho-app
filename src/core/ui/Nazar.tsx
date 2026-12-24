import { useEffect, useRef } from 'react'
import { cn } from '../lib/cn'

/**
 * L'œil de nazar de l'icône, en petit motif : verre océan, blanc, iris turquoise, pupille.
 * Dessiné avec les jetons, donc juste en clair comme en sombre. `blink` le fait cligner (chargement).
 * `follow` : sur les écrans vides, l'iris regarde là où l'on pose le doigt et l'œil cligne de temps en temps (C7).
 */
export function Nazar({ className, blink = false, follow = false }: { className?: string; blink?: boolean; follow?: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const iris = useRef<SVGGElement>(null)

  useEffect(() => {
    if (!follow || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const look = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect()
        if (!box || !iris.current) return
        const dx = e.clientX - (box.left + box.width / 2)
        const dy = e.clientY - (box.top + box.height / 2)
        const d = Math.hypot(dx, dy) || 1
        const k = Math.min(4, d / 30)
        iris.current.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`
      })
    }
    window.addEventListener('pointermove', look, { passive: true })
    window.addEventListener('pointerdown', look, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', look)
      window.removeEventListener('pointerdown', look)
    }
  }, [follow])

  return (
    <svg ref={svg} viewBox="0 0 48 48" className={cn('flex-none', className)} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="var(--accent)" />
      <circle cx="24" cy="24" r="14.5" fill="var(--surface)" />
      <g ref={iris} style={{ transition: 'transform 120ms ease-out' }}>
        <circle cx="24" cy="24" r="10.5" fill="color-mix(in srgb, var(--s3) 75%, var(--surface))" />
        <circle cx="24" cy="24" r="6" fill="var(--ink)" />
        <circle cx="21.2" cy="21.2" r="1.6" fill="var(--surface)" opacity="0.7" />
      </g>
      {blink || follow ? <rect x="8" y="8" width="32" height="32" rx="16" fill="var(--accent)" className="oho-blink" /> : null}
    </svg>
  )
}
