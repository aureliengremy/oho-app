import { Suspense, useEffect } from 'react'
import { Outlet } from 'react-router'
import { activeTools, findTool, MAX_TAB_TOOLS } from '@/tools/registry'
import { useHousehold } from '../household/useHousehold'
import { LoadingScreen } from './LoadingScreen'
import { TabBar } from './TabBar'

/** Coquille mobile : l'écran courant au-dessus, la barre d'onglets fixée en bas. */
export function AppShell() {
  const { activations } = useHousehold()
  const tabs = activeTools(activations).slice(0, MAX_TAB_TOOLS)
  // Une fois l'écran affiché, le code des onglets se charge en douce : le premier toucher sur
  // Courses ou Dépenses ouvre l'écran sans attendre le réseau.
  const tabKeys = tabs.map((t) => t.key).join(',')
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500))
    const handle = idle(() => {
      for (const key of tabKeys.split(',')) findTool(key)?.load().catch(() => {})
    })
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(handle)
  }, [tabKeys])
  return (
    <div className="min-h-full bg-surface pb-[calc(56px+env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-md">
        <Suspense fallback={<LoadingScreen />}>
          <Outlet />
        </Suspense>
      </div>
      <TabBar tools={tabs} />
    </div>
  )
}
