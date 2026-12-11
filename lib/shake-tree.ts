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
