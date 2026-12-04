/** Les quatre signes du clin d'œil, fixes. Même liste que la base (nudge.sign) et push-send. */
export const signs = [
  { key: 'thinking', emoji: '💭', label: 'Je pense à toi', said: (n: string) => `${n} pense à toi` },
  { key: 'good_day', emoji: '☀️', label: 'Bonne journée', said: (n: string) => `${n} te souhaite une bonne journée` },
  { key: 'coming', emoji: '🏃', label: 'J’arrive', said: (n: string) => `${n} arrive` },
  { key: 'hug', emoji: '🤗', label: 'Câlin', said: (n: string) => `${n} t’envoie un câlin` },
] as const

export type SignKey = (typeof signs)[number]['key']

export const signOf = (key: string) => signs.find((s) => s.key === key) ?? signs[0]
