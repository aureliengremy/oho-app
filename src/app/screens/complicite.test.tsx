import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeClient, seedRows, shoppingRows } from '@/test/fakeClient'
import { renderApp } from '@/test/renderApp'

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

const open = async (rows: Record<string, unknown[]>, path: string, heading: RegExp | string) => {
  const client = fakeClient({ userId: 'user-a', rows: rows as never })
  const router = renderApp(client, path)
  await screen.findByRole('heading', { level: 1, name: heading })
  return { client, router }
}

describe('dire merci depuis le fil', () => {
  it('un cœur sur les actions de l’autre, un merci annulable ; les mercis reçus sous les siennes', async () => {
    const mine = { id: 'log-2', household_id: 'hh-1', actor_id: 'user-a', tool_key: 'shopping', action: 'created', entity_label: 'Pain', created_at: new Date(Date.now() - 60_000).toISOString() }
    const thanked = { id: 'r-1', household_id: 'hh-1', activity_id: 'log-2', user_id: 'user-b', kind: 'thanks', created_at: '', updated_at: '', deleted_at: null }
    const { client } = await open({ ...seedRows, activity_log: [...seedRows.activity_log, mine], activity_reaction: [thanked] }, '/', /Aurélien/)
    const feed = (await screen.findByRole('heading', { name: 'Activité récente' })).closest('section')!

    expect(await within(feed).findByText('Auriane t’a dit merci')).toBeInTheDocument()
    expect(within(feed).getAllByRole('button', { name: 'Dire merci à Auriane' })).toHaveLength(1)

    const heart = within(feed).getByRole('button', { name: 'Dire merci à Auriane' })
    await userEvent.click(heart)
    expect(heart).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByText('Merci envoyé à Auriane')).toBeInTheDocument()
    await waitFor(() => expect(client.rows.activity_reaction.filter((r) => r.activity_id === 'log-1' && r.deleted_at === null)).toHaveLength(1))

    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    await waitFor(() => expect(client.rows.activity_reaction.filter((r) => r.activity_id === 'log-1' && r.deleted_at === null)).toHaveLength(0))
    expect(heart).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('un clin d’œil', () => {
  it('huit signes en touchant l’avatar de l’autre, envoyé en un toucher', async () => {
    const { client } = await open({ ...seedRows, nudge: [] }, '/', /Aurélien/)
    await userEvent.click(screen.getByRole('button', { name: 'Clin d’œil à Auriane' }))
    const sheet = await screen.findByRole('dialog', { name: /Un clin d’œil à Auriane/ })
    expect(within(sheet).getAllByRole('button').map((b) => b.textContent)).toEqual(expect.arrayContaining([expect.stringContaining('Je pense à toi'), expect.stringContaining('Câlin'), expect.stringContaining('Bisou'), expect.stringContaining('Bonne nuit')]))
    await userEvent.click(within(sheet).getByRole('button', { name: /Je pense à toi/ }))
    expect(await screen.findByText('Pensée envoyée à Auriane')).toBeInTheDocument()
    expect(client.rows.nudge).toMatchObject([{ household_id: 'hh-1', from_user: 'user-a', to_user: 'user-b', sign: 'thinking', big: false }])
  })

  it('garder le doigt sur un signe l’envoie en XXL', async () => {
    const { client } = await open({ ...seedRows, nudge: [] }, '/', /Aurélien/)
    await userEvent.click(screen.getByRole('button', { name: 'Clin d’œil à Auriane' }))
    const sheet = await screen.findByRole('dialog', { name: /Un clin d’œil à Auriane/ })
    const hug = within(sheet).getByRole('button', { name: /Câlin/ })
    const user = userEvent.setup({ delay: null })
    await user.pointer({ keys: '[MouseLeft>]', target: hug })
    await new Promise((r) => setTimeout(r, 650))
    await user.pointer({ keys: '[/MouseLeft]', target: hug })
    expect(await screen.findByText('GROS câlin envoyé à Auriane')).toBeInTheDocument()
    expect(client.rows.nudge).toMatchObject([{ sign: 'hug', big: true }])
  })

  it('le toucher sur son propre avatar ouvre les Réglages', async () => {
    await open(seedRows, '/', /Aurélien/)
    await userEvent.click(screen.getByRole('link', { name: 'Réglages' }))
    expect(await screen.findByRole('heading', { name: 'Réglages' })).toBeInTheDocument()
  })

  it('la bulle du signe reçu aujourd’hui, effacée au toucher', async () => {
    const nudge = { id: 'n-1', household_id: 'hh-1', from_user: 'user-b', to_user: 'user-a', sign: 'hug', seen_at: null, deleted_at: null, created_at: new Date().toISOString() }
    const { client } = await open({ ...seedRows, nudge: [nudge] }, '/', /Aurélien/)
    expect(await screen.findByText('Auriane t’envoie un câlin')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Effacer le clin d’œil' }))
    expect(screen.queryByText('Auriane t’envoie un câlin')).toBeNull()
    await waitFor(() => expect(client.rows.nudge[0].seen_at).not.toBeNull())
  })

  it('un signe d’hier ne s’affiche plus', async () => {
    const nudge = { id: 'n-1', household_id: 'hh-1', from_user: 'user-b', to_user: 'user-a', sign: 'hug', seen_at: null, deleted_at: null, created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() }
    await open({ ...seedRows, nudge: [nudge] }, '/', /Aurélien/)
    await screen.findByRole('heading', { name: 'Activité récente' })
    expect(screen.queryByText('Auriane t’envoie un câlin')).toBeNull()
  })
})

describe('ensemble depuis', () => {
  it('la date se pose dans Réglages, avec l’aperçu de la ligne d’accueil', async () => {
    const { client } = await open(seedRows, '/reglages', 'Réglages')
    const section = screen.getByRole('region', { name: 'Notre histoire' })
    await userEvent.type(within(section).getByLabelText('Ensemble depuis le'), '2024-04-10')
    expect(within(section).getByText(/Ensemble depuis \d+ ans?/)).toBeInTheDocument()
    await userEvent.click(within(section).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(client.rows.household[0].together_since).toBe('2024-04-10'))
  })

  it('l’accueil le rappelle, et fête les grands jours', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-04T09:00:00'))
    await open({ ...seedRows, household: [{ ...seedRows.household[0], together_since: '2025-12-04' }] }, '/', /Aurélien/)
    expect(screen.getByText('Ensemble depuis 1 an')).toBeInTheDocument()
    const card = screen.getByRole('region', { name: /1 an ensemble/ })
    await userEvent.click(within(card).getByRole('button', { name: 'Masquer' }))
    expect(screen.queryByRole('region', { name: /1 an ensemble/ })).toBeNull()
  })
})

describe('« Auriane fait les courses »', () => {
  it('le repère s’affiche quand l’autre vient de cocher, et la notification ouvre la saisie', async () => {
    const recent = new Date(Date.now() - 5 * 60_000).toISOString()
    const rows = { ...shoppingRows, checklist_item: shoppingRows.checklist_item.map((i) => (i.id === 'i-cafe' ? { ...i, checked_at: recent } : i)) }
    await open(rows, '/courses?ajouter=1', 'Épicerie')
    expect(screen.getByText('Auriane fait les courses')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /Ajouter des articles/ })).toHaveFocus()
  })

  it('pas de repère pour un cochage ancien', async () => {
    await open(shoppingRows, '/courses', 'Épicerie')
    expect(screen.queryByText('Auriane fait les courses')).toBeNull()
  })
})
