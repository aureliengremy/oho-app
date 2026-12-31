import { NavLink, useLocation } from 'react-router'
import { cn } from '../lib/cn'
import type { ToolDefinition } from '@/tools/registry'

/**
 * Barre d'onglets du bas : Accueil puis les outils activés, quatre au plus (décision D1).
 * Une seule pastille glisse d'un onglet à l'autre avec un léger rebond (immobile si le mouvement
 * est réduit) ; les icônes inactives sont un peu plus fines et l'onglet actif passe à l'encre.
 */
export function TabBar({ tools }: { tools: readonly ToolDefinition[] }) {
  const items = [{ path: '/', label: 'Accueil', emoji: '🏠' }, ...tools]
  const { pathname } = useLocation()
  const active = items.findIndex(({ path }) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)))
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="relative mx-auto flex max-w-md">
        {active >= 0 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-[7px] left-0 flex justify-center transition-transform duration-[280ms] ease-[cubic-bezier(0.3,1.4,0.5,1)]"
            style={{ width: `${100 / items.length}%`, transform: `translateX(${active * 100}%)` }}
          >
            <span className="h-7 w-12 rounded-pill bg-accent-tint" />
          </span>
        ) : null}
        {items.map(({ path, label, emoji }) => (
          <li key={path} className="relative min-w-0 flex-1">
            <NavLink
              to={path}
              end={path === '/'}
              onClick={(e) => {
                // L'icône touchée fait un petit saut pendant que la pastille glisse (C11).
                const icon = e.currentTarget.querySelector<HTMLElement>('[data-tab-icon]')
                if (!icon || typeof icon.animate !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
                icon.animate(
                  [{ transform: 'none' }, { transform: 'translateY(-6px) scale(1.12)', offset: 0.4 }, { transform: 'translateY(1px) scale(.97)', offset: 0.75 }, { transform: 'none' }],
                  { duration: 320, easing: 'ease-out' },
                )
              }}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-1 text-xs transition-colors duration-200 active:scale-95',
                  isActive ? 'font-semibold text-accent-ink' : 'text-ink-3',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span data-tab-icon className="flex h-7 w-12 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className={cn('text-xl leading-none transition-[transform,opacity] duration-200', isActive ? 'scale-110' : 'opacity-80')}
                    >
                      {emoji}
                    </span>
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
