import { expect, test } from '@playwright/test'
import { expectUsable, login, secondPhone, seed, unique, widerThanScreen } from './helpers'

/** Chaque écran, en clair puis en sombre : WCAG 2.1 AA et cibles de 44 px. */
const screens = [
  ['Accueil', '/'],
  ['Courses', `/courses/liste/${seed.groceries}`],
  ['Rayons', '/courses/rayons'],
  ['Agenda', '/agenda'],
  ['Agenda, mois', '/agenda?vue=mois'],
  ['Projets', '/projets'],
  ['À regarder', '/a-regarder'],
  ['À regarder, liste vide', '/a-regarder?statut=dropped'],
  ['Carnet', `/depenses/${seed.tripBook}`],
  ['Dépense', `/depenses/${seed.tripBook}/depense/${seed.lodging}`],
  ['Activité', '/activite'],
  ['Réglages', '/reglages'],
  ['État', '/etat'],
] as const

for (const scheme of ['light', 'dark'] as const) {
  test(`tous les écrans en ${scheme === 'light' ? 'clair' : 'sombre'}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await login(page)
    for (const [name, path] of screens) {
      await test.step(name, async () => {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.getByText(/^Chargement/)).toHaveCount(0)
        await expectUsable(page)
      })
    }
  })
}

/** Le plus petit téléphone encore courant (320 px) : aucun écran ne doit défiler de côté. */
test('aucun écran ne déborde sur un téléphone de 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await login(page)
  for (const [name, path] of screens) {
    await test.step(name, async () => {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText(/^Chargement/)).toHaveCount(0)
      expect(await widerThanScreen(page), name).toEqual([])
    })
  }
})

/**
 * « à l’instant » est plus long que « 14 h 05 » : sur un petit téléphone, il élargissait l'écran
 * de l'accueil. Le pire cas : une action d'Auriane (avec le cœur du merci) et un nom sans espace.
 */
test('« à l’instant » n’élargit jamais l’écran, même sur un petit téléphone', async ({ page, browser }) => {
  const auriane = await secondPhone(browser, 'auriane')
  const item = `Supercalifragilisticexpialidocious${unique()}`
  await auriane.page.goto(`/courses/liste/${seed.groceries}`)
  await auriane.page.getByRole('textbox', { name: /Ajouter des articles/ }).fill(item)
  await auriane.page.getByRole('textbox', { name: /Ajouter des articles/ }).press('Enter')
  await expect(auriane.page.getByRole('checkbox', { name: item })).toBeVisible()
  await auriane.context.close()

  await page.setViewportSize({ width: 320, height: 700 })
  await login(page)
  for (const path of ['/', '/activite']) {
    await page.goto(path)
    await expect(page.getByText('à l’instant').first()).toBeVisible()
    expect(await widerThanScreen(page), path).toEqual([])
  }
})
