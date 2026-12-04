import { useEffect, useState } from 'react'

/** L'heure courante en millisecondes, relue toutes les `every` ms (pour ce qui expire avec le temps). */
export function useNow(every = 60_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), every)
    return () => window.clearInterval(t)
  }, [every])
  return now
}
