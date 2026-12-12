// „Scutură bradul”: zilele evenimentului, ziua de azi (ora României) și cadoul (5–35 puncte, cu noroc controlat).

export const TREE_SETTING = 'shake_tree'
export const TREE_DEFAULT = { enabled: false, start: '2026-12-15', end: '2026-12-21' }
export const TREE_STREAK_BONUS = 25

/** Data de azi la București, ca „YYYY-MM-DD”. */
export function roToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function addDays(day: string, n: number): string {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function eventDays(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end && out.length < 31; d = addDays(d, 1)) out.push(d)
  return out
}

export function isDay(v: any): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z'))
}

/** Cadourile posibile și șansele lor (procente). Media e ~12 puncte; 35 e „cadoul de aur”. */
export const GIFTS: { points: number; weight: number }[] = [
  { points: 5, weight: 20 }, { points: 8, weight: 18 }, { points: 10, weight: 18 }, { points: 12, weight: 14 },
  { points: 15, weight: 12 }, { points: 20, weight: 8 }, { points: 25, weight: 6 }, { points: 30, weight: 3 }, { points: 35, weight: 1 },
]

/** Alege cadoul; `r` e un număr în [0, 1). */
export function rollGift(r: number): number {
  const total = GIFTS.reduce((s, g) => s + g.weight, 0)
  let x = Math.max(0, Math.min(0.999999, r)) * total
  for (const g of GIFTS) { if (x < g.weight) return g.points; x -= g.weight }
  return GIFTS[0].points
}

export const dayLabel = (day: string) =>
  new Date(day + 'T12:00:00Z').toLocaleDateString('ro-RO', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })

/** Ce cadou cade, după puncte: mic 5–8, mediu 10–12, mare 15–20, special 25–30, de aur 35; „bonus” pentru 7 din 7. */
export type GiftTier = 'mic' | 'mediu' | 'mare' | 'special' | 'aur' | 'bonus'
export function giftTier(points: number, bonus = 0): GiftTier {
  if (bonus > 0) return 'bonus'
  if (points >= 35) return 'aur'
  if (points >= 25) return 'special'
  if (points >= 15) return 'mare'
  if (points >= 10) return 'mediu'
  return 'mic'
}
export const GIFT_INFO: Record<GiftTier, { img: string; name: string; colors: string[] }> = {
  mic: { img: '/scutura-bradul/cadou-mic.webp', name: 'Cadoul roșu', colors: ['#e23b4a', '#ffffff', '#ffd1d6'] },
  mediu: { img: '/scutura-bradul/cadou-mediu.webp', name: 'Cadoul verde', colors: ['#1f9d55', '#f5c542', '#ffffff'] },
  mare: { img: '/scutura-bradul/cadou-mare.webp', name: 'Cadoul albastru', colors: ['#2f6fe0', '#c9d6ea', '#ffffff', '#7ec8ff'] },
  special: { img: '/scutura-bradul/cadou-special.webp', name: 'Cadoul special', colors: ['#8a2be2', '#ff3d9a', '#4ad6ff', '#ffffff'] },
  aur: { img: '/scutura-bradul/cadou-aur.webp', name: 'Cadoul de aur', colors: ['#ffd75e', '#f0a91a', '#e23b4a', '#fff6c9'] },
  bonus: { img: '/scutura-bradul/cadou-bonus.webp', name: 'Cadoul 7 din 7', colors: ['#ffd75e', '#f0a91a', '#e23b4a', '#fff6c9', '#ffffff'] },
}
