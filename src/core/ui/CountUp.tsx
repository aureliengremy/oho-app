import { useEffect, useRef, useState } from 'react'

const quiet = () => import.meta.env.MODE === 'test' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Un nombre qui défile jusqu'à sa valeur en une demi-seconde quand il apparaît ou change (lot 21, C2).
 * Immobile si le téléphone demande moins d'animations. Les lecteurs d'écran ne lisent que la valeur finale.
 */
export function CountUp({ value, format, duration = 550 }: { value: number; format: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(() => (quiet() ? value : 0))
  const from = useRef(shown)
  useEffect(() => {
    if (quiet()) {
      from.current = value
      return
    }
    const start = performance.now()
    const origin = from.current
    let frame = requestAnimationFrame(function step(t) {
      const p = Math.min(1, (t - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      const next = origin + (value - origin) * eased
      from.current = next
      setShown(p < 1 ? next : value)
      if (p < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, duration])
  if (quiet()) return <>{format(value)}</>
  return (
    <>
      <span aria-hidden="true">{format(Math.round(shown))}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  )
}
