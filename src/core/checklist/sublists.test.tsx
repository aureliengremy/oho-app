import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeClient, shoppingRows, tripRows } from '@/test/fakeClient'
import { renderApp } from '@/test/renderApp'

/** Sous-listes (lot 18), dans la checklist d'un voyage et dans les Courses. */

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-22T12:00:00'))
})
afterEach(() => vi.useRealTimers())

type Client = ReturnType<typeof fakeClient>
const live = (client: Client) => client.rows.checklist_item.filter((r) => r.deleted_at === null)
const byLabel = (client: Client, label: string) => live(client).find((r) => r.label === label)

const openTrip = async () => {
  const client = fakeClient({ userId: 'user-a', rows: tripRows })
  renderApp(client, '/projets/trip-lisbonne/checklist')
  await screen.findByRole('heading', { level: 1, name: 'Lisbonne & Porto' })
  return client
}

/** Ajoute « Valise » puis l'ouvre et allume sa sous-liste avec ces éléments. */
const makeValise = async (entries: string) => {
  await userEvent.type(screen.getByRole('textbox', { name: 'Ajouter à la checklist' }), 'Valise{Enter}')
  await userEvent.click(screen.getByRole('button', { name: 'Modifier Valise' }))
  const sheet = await screen.findByRole('dialog', { name: /Valise/ })
  const toggle = within(sheet).getByRole('switch', { name: 'Sous-liste' })
  expect(toggle).toHaveAttribute('aria-checked', 'false')
  await userEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-checked', 'true')
  expect(within(sheet).queryByLabelText('Quantité')).not.toBeInTheDocument()
  await userEvent.type(within(sheet).getByLabelText('Dans Valise'), entries)
  await userEvent.click(within(sheet).getByRole('button', { name: 'Enregistrer avec ses éléments' }))
}

describe('sous-listes dans la checklist d’un voyage', () => {
  it('le switch fait de Valise une sous-liste, cochée quand tout est prêt', async () => {
    const client = await openTrip()
    await makeValise('T-shirts ×5, chargeurs')

    const inside = await screen.findByRole('list', { name: 'Dans Valise' })
    expect(within(inside).getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))).toEqual(['T-shirts', 'Chargeurs'])
    // Passeports (coché), Adaptateur, T-shirts, Chargeurs : Valise elle-même ne compte pas.
    expect(screen.getByText('Prêt à 25 %')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Valise' })).toHaveAttribute('aria-checked', 'false')

    await waitFor(() => {
      const valise = byLabel(client, 'Valise')
      expect(valise).toMatchObject({ is_group: true, quantity: null })
      expect(live(client).filter((r) => r.parent_id === valise!.id).map((r) => [r.label, r.quantity])).toEqual([
        ['T-shirts', '5'],
        ['Chargeurs', null],
      ])
    })

    await userEvent.click(within(inside).getByRole('checkbox', { name: 'T-shirts' }))
    expect(screen.getByRole('checkbox', { name: 'Valise' })).toHaveAttribute('aria-checked', 'mixed')
    expect(screen.getByText('Prêt à 50 %')).toBeInTheDocument()

    await userEvent.click(within(inside).getByRole('checkbox', { name: 'Chargeurs' }))
    expect(screen.getByRole('checkbox', { name: 'Valise' })).toBeChecked()
    // Finie, elle se replie.
    expect(screen.queryByRole('list', { name: 'Dans Valise' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Déplier Valise' })).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(byLabel(client, 'Valise')?.checked).toBe(true))
  })

  it('l’anneau coche tout ce qui reste, et « Annuler » remet comme avant', async () => {
    const client = await openTrip()
    await makeValise('Pyjama, maillot')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Pyjama' }))

    await userEvent.click(screen.getByRole('checkbox', { name: 'Valise' }))
    expect(screen.getByRole('checkbox', { name: 'Valise' })).toBeChecked()
    await waitFor(() => expect(byLabel(client, 'Maillot')?.checked).toBe(true))

    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    await waitFor(() => expect(byLabel(client, 'Maillot')?.checked).toBe(false))
    expect(byLabel(client, 'Pyjama')?.checked).toBe(true)
    expect(screen.getByRole('checkbox', { name: 'Valise' })).toHaveAttribute('aria-checked', 'mixed')
  })

  it('ajoute dans la sous-liste depuis la checklist', async () => {
    const client = await openTrip()
    await makeValise('Pyjama')
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter dans Valise' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Ajouter dans Valise' }), 'Crème solaire, pyjama{Enter}')
    const inside = screen.getByRole('list', { name: 'Dans Valise' })
    expect(within(inside).getAllByRole('checkbox')).toHaveLength(2)
    await waitFor(() => expect(byLabel(client, 'Crème solaire')?.parent_id).toBe(byLabel(client, 'Valise')?.id))
  })

  it('éteindre le switch demande quoi faire des éléments : les garder', async () => {
    const client = await openTrip()
    await makeValise('Pyjama, maillot')
    await screen.findByRole('list', { name: 'Dans Valise' })
    await userEvent.click(screen.getByRole('button', { name: 'Modifier Valise' }))
    const sheet = await screen.findByRole('dialog', { name: /Valise/ })
    await userEvent.click(within(sheet).getByRole('switch', { name: 'Sous-liste' }))
    expect(within(sheet).getByText('Valise contient 2 éléments. Qu’en faire ?')).toBeInTheDocument()
    expect(within(sheet).getByRole('radio', { name: 'Les garder dans la liste' })).toBeChecked()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Enregistrer' }))

    expect(screen.queryByRole('list', { name: 'Dans Valise' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Pyjama' })).toBeInTheDocument()
    await waitFor(() => {
      expect(byLabel(client, 'Valise')?.is_group).toBe(false)
      expect(byLabel(client, 'Pyjama')?.parent_id).toBeNull()
    })
  })

  it('supprimer Valise emporte ses éléments', async () => {
    const client = await openTrip()
    await makeValise('Pyjama, maillot')
    await screen.findByRole('list', { name: 'Dans Valise' })
    await userEvent.click(screen.getByRole('button', { name: 'Modifier Valise' }))
    const sheet = await screen.findByRole('dialog', { name: /Valise/ })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Supprimer avec ses 2 éléments' }))
    expect(screen.queryByRole('checkbox', { name: 'Pyjama' })).not.toBeInTheDocument()
    await waitFor(() => expect(byLabel(client, 'Pyjama')).toBeUndefined())
  })

  it('reprendre la checklist d’un autre voyage recopie les sous-listes', async () => {
    const client = fakeClient({ userId: 'user-a', rows: tripRows })
    const router = renderApp(client, '/projets/trip-lisbonne/checklist')
    await screen.findByRole('heading', { level: 1, name: 'Lisbonne & Porto' })
    await makeValise('Pyjama, maillot')
    await waitFor(() => expect(byLabel(client, 'Maillot')).toBeDefined())
    await userEvent.click(screen.getByRole('checkbox', { name: 'Pyjama' }))

    await router.navigate('/projets/trip-japon/checklist')
    await userEvent.click(await screen.findByRole('button', { name: 'Reprendre celle d’un autre projet' }))
    const sheet = await screen.findByRole('dialog', { name: /Reprendre une checklist/ })
    // Les éléments simples comptent, pas les sous-listes : Passeports, Adaptateur, Pyjama, Maillot.
    await userEvent.click(within(sheet).getByRole('button', { name: /Lisbonne & Porto.*4 éléments/ }))
    const inside = await screen.findByRole('list', { name: 'Dans Valise' })
    expect(within(inside).getAllByRole('checkbox').map((c) => c.getAttribute('aria-checked'))).toEqual(['false', 'false'])
    await waitFor(() => {
      const list = client.rows.checklist.find((l) => l.trip_id === 'trip-japon' && l.deleted_at === null)
      const valise = live(client).find((r) => r.checklist_id === list?.id && r.label === 'Valise')
      expect(valise).toMatchObject({ is_group: true })
      expect(live(client).filter((r) => r.parent_id === valise!.id).map((r) => [r.label, r.checked])).toEqual([
        ['Pyjama', false],
        ['Maillot', false],
      ])
    })
  })
})

describe('sous-listes dans les Courses', () => {
  const openShopping = async () => {
    const client = fakeClient({ userId: 'user-a', rows: shoppingRows })
    renderApp(client, '/courses')
    await screen.findByRole('heading', { level: 1, name: 'Épicerie' })
    return client
  }

  it('Pain au levain devient « Apéro » avec ses éléments ; fini, il part au panier puis se vide avec eux', async () => {
    const client = await openShopping()
    await userEvent.click(screen.getByRole('button', { name: 'Modifier Piles AA' }))
    const sheet = await screen.findByRole('dialog', { name: /Piles AA/ })
    await userEvent.clear(within(sheet).getByLabelText('Nom'))
    await userEvent.type(within(sheet).getByLabelText('Nom'), 'Apéro')
    await userEvent.click(within(sheet).getByRole('switch', { name: 'Sous-liste' }))
    await userEvent.type(within(sheet).getByLabelText('Dans Apéro'), 'chips, olives')
    await userEvent.click(within(sheet).getByRole('button', { name: 'Enregistrer avec ses éléments' }))

    const inside = await screen.findByRole('list', { name: 'Dans Apéro' })
    expect(within(inside).getAllByRole('checkbox')).toHaveLength(2)
    // La pastille compte Chips et Olives à la place de Piles AA : 4 → 5.
    expect(within(screen.getByRole('navigation', { name: 'Listes de courses' })).getByRole('link', { name: /Épicerie\s*5/ })).toBeInTheDocument()

    await userEvent.click(within(inside).getByRole('checkbox', { name: 'Chips' }))
    await userEvent.click(within(inside).getByRole('checkbox', { name: 'Olives' }))
    expect(screen.getByRole('button', { name: /Dans le panier/ })).toHaveTextContent('2')
    await waitFor(() => expect(client.rows.checklist_item.find((r) => r.label === 'Apéro')?.checked).toBe(true))

    await userEvent.click(screen.getByRole('button', { name: 'Vider les cochés' }))
    await waitFor(() => expect(live(client).filter((r) => ['Apéro', 'Chips', 'Olives', 'Café'].includes(r.label as string))).toEqual([]))
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))
    await waitFor(() => expect(live(client).filter((r) => ['Apéro', 'Chips', 'Olives'].includes(r.label as string))).toHaveLength(3))
  })
})
