import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeClient, tripRows, watchRows } from '@/test/fakeClient'
import { renderApp } from '@/test/renderApp'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
})
afterEach(() => vi.useRealTimers())

const home = async (rows: Record<string, unknown[]>, now: string) => {
  vi.setSystemTime(new Date(now))
  const client = fakeClient({ userId: 'user-a', rows: rows as never })
  const router = renderApp(client, '/')
  await screen.findByRole('heading', { level: 1, name: /Aurélien/ })
  return router
}

describe('« Il y a un an » sur l’accueil', () => {
  it('rappelle le voyage de ce jour-là et rouvre sa fiche', async () => {
    const router = await home(tripRows, '2027-11-08T19:00:00')
    const card = await screen.findByRole('region', { name: 'Il y a un an' })
    expect(card).toHaveTextContent('Lisbonne & Porto')
    expect(card).toHaveTextContent('Vous étiez en voyage · jour 3 sur 11')
    await userEvent.click(within(card).getByRole('link', { name: /Revoir le voyage/ }))
    expect(router.state.location.pathname).toBe('/voyages/trip-lisbonne')
    expect(await screen.findByText(/Il y a un an jour pour jour/)).toBeInTheDocument()
  })

  it('sinon un titre vu ce jour-là, avec vos deux notes ; masquable pour la journée', async () => {
    const rows = { ...watchRows, watch_item: watchRows.watch_item.map((i) => (i.id === 'w-sev' ? { ...i, status: 'watched', watched_at: '2026-03-14T21:00:00' } : i)) }
    await home(rows, '2027-03-14T19:00:00')
    const card = await screen.findByRole('region', { name: 'Il y a un an' })
    expect(card).toHaveTextContent('Vous regardiez Severance')
    expect(card).toHaveTextContent(/Aurélien\s*5 sur 5/)
    await userEvent.click(within(card).getByRole('button', { name: 'Masquer ce souvenir' }))
    expect(screen.queryByRole('region', { name: 'Il y a un an' })).toBeNull()
  })

  it('rien du tout sans souvenir', async () => {
    await home(tripRows, '2027-01-20T19:00:00')
    await screen.findByRole('heading', { name: 'Activité récente' })
    expect(screen.queryByRole('region', { name: 'Il y a un an' })).toBeNull()
  })
})
