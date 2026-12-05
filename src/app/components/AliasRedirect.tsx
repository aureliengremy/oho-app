import { Navigate, useLocation } from 'react-router'

/** Ancienne adresse d'un outil (ex. `/voyages/…` devenu `/projets/…`) : même chemin, même recherche. */
export function AliasRedirect({ from, to }: { from: string; to: string }) {
  const { pathname, search, hash } = useLocation()
  return <Navigate to={`${to}${pathname.slice(from.length)}${search}${hash}`} replace />
}
