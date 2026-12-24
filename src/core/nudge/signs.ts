/**
 * Les huit signes du clin d'œil, fixes (quatre au lot 17, quatre de plus au lot 21).
 * Même liste que la base (nudge.sign) et push-send. `said` : la bulle reçue ; `sent` : le toast d'envoi ;
 * `big` : la version XXL (appui long) ; `vibrate` : le rythme de la vibration sur Android.
 */
export const signs = [
  {
    key: 'hug',
    emoji: '🤗',
    label: 'Câlin',
    said: (n: string, big = false) => `${n} t’envoie un ${big ? 'GROS ' : ''}câlin`,
    sent: (n: string, big = false) => `${big ? 'GROS câlin' : 'Câlin'} envoyé à ${n}`,
    vibrate: [40, 60, 90],
  },
  {
    key: 'thinking',
    emoji: '💭',
    label: 'Je pense à toi',
    said: (n: string, big = false) => (big ? `${n} pense très fort à toi` : `${n} pense à toi`),
    sent: (n: string) => `Pensée envoyée à ${n}`,
    vibrate: [20],
  },
  {
    key: 'good_day',
    emoji: '☀️',
    label: 'Bonne journée',
    said: (n: string, big = false) => (big ? `${n} te souhaite une super journée` : `${n} te souhaite une bonne journée`),
    sent: (n: string) => `Bonne journée envoyée à ${n}`,
    vibrate: [25, 40, 25],
  },
  {
    key: 'coming',
    emoji: '🏃',
    label: 'J’arrive',
    said: (n: string, big = false) => (big ? `${n} arrive, et vite` : `${n} arrive`),
    sent: (n: string) => `${n} sait que tu arrives`,
    vibrate: [15, 30, 15, 30, 15],
  },
  {
    key: 'kiss',
    emoji: '💋',
    label: 'Bisou',
    said: (n: string, big = false) => `${n} t’envoie un ${big ? 'GROS ' : ''}bisou`,
    sent: (n: string, big = false) => `${big ? 'GROS bisou' : 'Bisou'} envoyé à ${n}`,
    vibrate: [30, 50, 30],
  },
  {
    key: 'miss',
    emoji: '🥺',
    label: 'Tu me manques',
    said: (n: string, big = false) => (big ? `Tu manques énormément à ${n}` : `Tu manques à ${n}`),
    sent: (n: string) => `« Tu me manques » envoyé à ${n}`,
    vibrate: [60],
  },
  {
    key: 'night',
    emoji: '🌙',
    label: 'Bonne nuit',
    said: (n: string, big = false) => (big ? `${n} te souhaite une très douce nuit` : `${n} te souhaite une bonne nuit`),
    sent: (n: string) => `Bonne nuit envoyée à ${n}`,
    vibrate: [50],
  },
  {
    key: 'courage',
    emoji: '💪',
    label: 'Courage',
    said: (n: string, big = false) => `${n} t’envoie ${big ? 'plein de ' : 'du '}courage`,
    sent: (n: string) => `Courage envoyé à ${n}`,
    vibrate: [20, 30, 20, 30, 60],
  },
] as const

export type SignKey = (typeof signs)[number]['key']
export type Sign = (typeof signs)[number]

/** Les quatre premiers existaient avant le lot 21 ; les autres sont marqués « nouveau » un temps. */
export const newSigns: readonly SignKey[] = ['kiss', 'miss', 'night', 'courage']

export const signOf = (key: string): Sign => signs.find((s) => s.key === key) ?? signs[1]
