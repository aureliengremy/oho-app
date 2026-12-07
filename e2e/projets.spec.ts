import { expect, test } from '@playwright/test'
import { expectUsable, login, seed, unique } from './helpers'

test('créer un projet daté, puis y noter une idée', async ({ page }) => {
  const title = `Gaspésie ${unique()}`
  await login(page)
  await page.goto('/projets')
  await page.getByRole('button', { name: 'Projet' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nouveau projet' })
  await expectUsable(page)
  await sheet.getByLabel('Titre').fill(title)
  await sheet.getByLabel('Début').fill('2027-07-10')
  await sheet.getByLabel('Fin').fill('2027-07-20')
  await sheet.getByRole('button', { name: 'Créer le projet' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()

  await page.getByRole('textbox', { name: 'Nouvelle idée' }).fill('Rocher Percé')
  // Projets écrit directement (sans file hors ligne) : on attend la réponse avant de recharger.
  const saved = page.waitForResponse((r) => r.url().includes('/rest/v1/trip_activity') && r.request().method() !== 'GET')
  await page.getByRole('textbox', { name: 'Nouvelle idée' }).press('Enter')
  await expect(page.getByRole('checkbox', { name: 'Rocher Percé' })).toBeVisible()
  expect((await saved).ok()).toBe(true)
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Rocher Percé' })).toBeVisible()
})

test('les quatre onglets d’un projet passent l’audit', async ({ page }) => {
  await login(page)
  for (const tab of ['idees', 'checklist', 'reservations', 'budget']) {
    await page.goto(`/projets/${seed.trip}/${tab}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Lisbonne & Porto' })).toBeVisible()
    await expect(page.getByText(/^Chargement/)).toHaveCount(0)
    await expectUsable(page)
  }
})

test('un article urgent monte en haut des Courses et l’ancienne adresse des voyages marche encore', async ({ page }) => {
  const label = `Lait ${unique()}`
  await login(page)
  await page.goto('/courses')
  await page.getByRole('textbox', { name: /Ajouter des articles/ }).fill(`${label} !!`)
  await page.getByRole('textbox', { name: /Ajouter des articles/ }).press('Enter')
  const urgent = page.getByRole('region', { name: 'Il en manque vraiment' })
  await expect(urgent.getByRole('checkbox', { name: label })).toBeVisible()
  await expectUsable(page)

  await page.goto(`/voyages/${seed.trip}/checklist`)
  await expect(page).toHaveURL(new RegExp(`/projets/${seed.trip}/checklist`))
})
