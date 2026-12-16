import { createElement, lazy, Suspense, type ComponentType } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { RequireAuth } from '@/core/auth/RequireAuth'
import { HouseholdProvider } from '@/core/household/HouseholdProvider'
import { ErrorReporter } from '@/core/errors/ErrorReporter'
import { RouteError } from '@/core/errors/RouteError'
import { AppShell } from '@/core/layout/AppShell'
import { LoadingScreen } from '@/core/layout/LoadingScreen'
import { SyncProvider } from '@/core/sync/SyncProvider'
import { tools } from '@/tools/registry'
import { AliasRedirect } from './components/AliasRedirect'
import { HomeScreen } from './screens/HomeScreen'

/**
 * Écran chargé à la demande : seul l'accueil part avec l'app. La connexion, les réglages, l'état
 * du système et l'activité complète n'alourdissent plus le premier chargement.
 */
function screen<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return createElement(lazy(() => load().then((m) => ({ default: m[name] }))))
}

const login = screen(() => import('@/core/auth/LoginScreen'), 'LoginScreen')
const password = screen(() => import('@/core/auth/PasswordScreen'), 'PasswordScreen')
const activity = screen(() => import('./screens/ActivityScreen'), 'ActivityScreen')
const settings = screen(() => import('./screens/SettingsScreen'), 'SettingsScreen')
const status = screen(() => import('./screens/StatusScreen'), 'StatusScreen')

// Chaque outil est chargé à la demande depuis le registre.
const toolRoutes: RouteObject[] = tools.flatMap((tool) => [
  { path: `${tool.path.slice(1)}/*`, element: createElement(lazy(tool.load)) },
  ...(tool.aliases ?? []).map((alias) => ({ path: `${alias.slice(1)}/*`, element: <AliasRedirect from={alias} to={tool.path} /> })),
])

export const routes: RouteObject[] = [
  { path: '/connexion', element: <Suspense fallback={<LoadingScreen />}>{login}</Suspense> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <HouseholdProvider>
          <SyncProvider>
            <ErrorReporter />
            <AppShell />
          </SyncProvider>
        </HouseholdProvider>
      </RequireAuth>
    ),
    errorElement: <RouteError />,
    children: [
      {
        // Une erreur dans un écran s'affiche dans la coquille (barre d'onglets comprise).
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomeScreen /> },
          { path: 'activite', element: activity },
          { path: 'reglages', element: settings },
          { path: 'etat', element: status },
          { path: 'mot-de-passe', element: password },
          ...toolRoutes,
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]
