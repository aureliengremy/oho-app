import { describe, expect, it } from 'vitest'
import { formatDigest, outcome } from './message'

const digest = { digest_id: 'd', tool_key: 'shopping', item_count: 1, actor_names: ['Auriane'], labels: ['Lait'], entity_types: ['checklist_item'] }

describe('le message regroupé', () => {
  it('un ajout : le libellé', () => {
    expect(formatDigest(digest)).toEqual({ title: 'OhO · Courses', body: 'Auriane a ajouté « Lait ».', url: '/courses', tag: 'oho-shopping' })
  })

  it('plusieurs ajouts : le nombre puis les libellés', () => {
    expect(formatDigest({ ...digest, item_count: 3, labels: ['Lait', 'Pain', 'Avocats'] }).body).toBe(
      'Auriane a ajouté 3 articles : « Lait », « Pain » et « Avocats ».',
    )
    expect(formatDigest({ ...digest, item_count: 7, labels: ['A', 'B', 'C', 'D', 'E'] }).body).toBe(
      'Auriane a ajouté 7 articles : « A », « B », « C », « D », « E »…',
    )
  })

  it('deux auteurs, un autre outil, un outil inconnu', () => {
    const m = formatDigest({ ...digest, tool_key: 'watchlist', item_count: 2, actor_names: ['Auriane', 'Aurélien'], labels: [] })
    expect(m).toMatchObject({ title: 'OhO · À regarder', body: 'Auriane et Aurélien ont ajouté 2 titres.', url: '/a-regarder' })
    expect(formatDigest({ ...digest, tool_key: 'recettes', labels: [] })).toMatchObject({ title: 'OhO', body: 'Auriane a ajouté un élément.', url: '/' })
  })

  it('404 et 410 retirent l’appareil, le reste compte un échec', () => {
    expect([201, 404, 410, 429, 500].map(outcome)).toEqual(['ok', 'gone', 'gone', 'failed', 'failed'])
  })
})

describe('les gestes entre vous deux', () => {
  const gesture = (tool_key: string, patch: Partial<typeof digest> = {}) => formatDigest({ ...digest, tool_key, actor_names: ['Aurélien'], ...patch })

  it('merci : la ligne remerciée, ou le nombre', () => {
    expect(gesture('thanks', { labels: ['Lait'] })).toEqual({ title: 'OhO', body: 'Aurélien te dit merci pour « Lait ».', url: '/activite', tag: 'oho-thanks' })
    expect(gesture('thanks', { item_count: 3 }).body).toBe('Aurélien te dit merci (3).')
  })

  it('clin d’œil : le dernier signe', () => {
    expect(gesture('nudge', { labels: ['thinking'] }).body).toBe('Aurélien pense à toi.')
    expect(gesture('nudge', { labels: ['thinking', 'hug'], item_count: 2 }).body).toBe('Aurélien t’envoie un câlin.')
    expect(gesture('nudge', { labels: ['kiss:gros'] }).body).toBe('Aurélien t’envoie un GROS bisou.')
    expect(gesture('nudge', { labels: ['night'] }).body).toBe('Aurélien te souhaite une bonne nuit.')
    expect(gesture('nudge', { labels: ['miss:croise'] }).body).toBe('Tu manques à Aurélien. Vous avez pensé l’un à l’autre au même moment 💞')
  })

  it('jour de fête et début des courses', () => {
    expect(gesture('together', { actor_names: [], labels: ['1 an'] }).body).toBe('1 an ensemble aujourd’hui. Bonne fête à vous deux !')
    expect(gesture('shopping_run', { actor_names: ['Auriane'], labels: ['Épicerie'] })).toEqual({
      title: 'OhO · Courses',
      body: 'Auriane fait les courses · Épicerie : il manque quelque chose ?',
      url: '/courses?ajouter=1',
      tag: 'oho-shopping-run',
    })
  })

  it('il manque vraiment quelque chose', () => {
    expect(gesture('urgent', { actor_names: ['Aurélien'], labels: ['Lait'] })).toEqual({
      title: 'OhO · Courses',
      body: 'Aurélien : il manque vraiment lait.',
      url: '/courses',
      tag: 'oho-urgent',
    })
  })
})
