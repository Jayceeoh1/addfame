// Concursuri sezoniere reutilizabile (Christmas Race, Valentine's, Easter Egg Hunt, ...).
// Fișierul e pur (fără server): tipuri, teme, misiuni și calcule folosite și în pagini, și pe server.
import { referralProfileReady } from '@/lib/profile-complete'

export type ThemeKey = 'christmas' | 'valentine' | 'easter' | 'summer' | 'birthday'

export type MissionKey =
  | 'daily_open' | 'daily_gift' | 'streak7' | 'quiz' | 'hidden_item' | 'runner' | 'golden_runner'
  | 'ref_influencer' | 'ref_brand' | 'ref_brand_paid' | 'collab_done'

export const MISSION_KEYS: MissionKey[] = ['daily_open', 'daily_gift', 'streak7', 'quiz', 'hidden_item', 'runner', 'golden_runner', 'ref_influencer', 'ref_brand', 'ref_brand_paid', 'collab_done']

export interface Mission {
  key: MissionKey
  title: string
  description: string | null
  points: number
  points_max: number | null
  daily_limit: number | null
  total_limit: number | null
  enabled: boolean
  sort: number
}

export interface Prize { place: number; title: string; image?: string | null }

export interface Challenge {
  id: string
  slug: string
  name: string
  theme: ThemeKey
  starts_on: string
  ends_on: string
  enabled: boolean
  top_n: number
  prizes: Prize[]
  rules_url: string | null
  intro: string | null
}

/** Ce apare pe ecran pentru fiecare temă. Imaginile lipsă se înlocuiesc cu emoji. */
export interface ThemeInfo {
  label: string
  emoji: string
  colors: { from: string; to: string; accent: string; soft: string }
  runner: { name: string; img: string; emoji: string }
  golden: { name: string; img: string; emoji: string }
  hidden: { name: string; img: string; emoji: string }
  banner: string | null
  trophy: string
  quizBox: string
  gift: { closed: string; emoji: string }
  confetti: string[]
  snow: boolean
}

const C = '/concurs/christmas'
export const THEMES: Record<ThemeKey, ThemeInfo> = {
  christmas: {
    label: 'Crăciun', emoji: '🎄',
    colors: { from: '#1b1446', to: '#5a35e6', accent: '#ffd56b', soft: '#efeaff' },
    runner: { name: 'spiridușul', img: `${C}/spiridus.webp`, emoji: '🧝' },
    golden: { name: 'spiridușul de aur', img: `${C}/spiridus-aur.webp`, emoji: '🌟' },
    hidden: { name: 'globul', img: `${C}/glob.webp`, emoji: '🔮' },
    banner: `${C}/banner.webp`, trophy: `${C}/trofeu.webp`, quizBox: `${C}/intrebare.webp`,
    gift: { closed: '/scutura-bradul/cadou-special.webp', emoji: '🎁' },
    confetti: ['#e23b4a', '#1f9d55', '#ffd75e', '#ffffff', '#5a35e6'], snow: true,
  },
  valentine: {
    label: 'Valentine’s', emoji: '💘',
    colors: { from: '#5b0f2e', to: '#e23b6a', accent: '#ffd1de', soft: '#ffeef3' },
    runner: { name: 'cupidonul', img: '/concurs/valentine/cupidon.webp', emoji: '💘' },
    golden: { name: 'cupidonul de aur', img: '/concurs/valentine/cupidon-aur.webp', emoji: '💛' },
    hidden: { name: 'inimioara', img: '/concurs/valentine/inima.webp', emoji: '💝' },
    banner: null, trophy: '/concurs/valentine/trofeu.webp', quizBox: '/concurs/valentine/intrebare.webp',
    gift: { closed: '/concurs/valentine/cadou.webp', emoji: '💌' },
    confetti: ['#e23b6a', '#ff8fb1', '#ffffff', '#ffd1de'], snow: false,
  },
  easter: {
    label: 'Paște', emoji: '🐣',
    colors: { from: '#1f4d2b', to: '#3fae6a', accent: '#ffe27a', soft: '#eafaef' },
    runner: { name: 'iepurașul', img: '/concurs/easter/iepuras.webp', emoji: '🐰' },
    golden: { name: 'iepurașul de aur', img: '/concurs/easter/iepuras-aur.webp', emoji: '🌟' },
    hidden: { name: 'oul', img: '/concurs/easter/ou.webp', emoji: '🥚' },
    banner: null, trophy: '/concurs/easter/trofeu.webp', quizBox: '/concurs/easter/intrebare.webp',
    gift: { closed: '/concurs/easter/cadou.webp', emoji: '🧺' },
    confetti: ['#ffe27a', '#8fd6a5', '#ffb3c7', '#b3d4ff', '#ffffff'], snow: false,
  },
  summer: {
    label: 'Vară', emoji: '☀️',
    colors: { from: '#0b4a6f', to: '#17a2c7', accent: '#ffd56b', soft: '#e6f7fc' },
    runner: { name: 'crabul', img: '/concurs/summer/crab.webp', emoji: '🦀' },
    golden: { name: 'crabul de aur', img: '/concurs/summer/crab-aur.webp', emoji: '🌟' },
    hidden: { name: 'scoica', img: '/concurs/summer/scoica.webp', emoji: '🐚' },
    banner: null, trophy: '/concurs/summer/trofeu.webp', quizBox: '/concurs/summer/intrebare.webp',
    gift: { closed: '/concurs/summer/cadou.webp', emoji: '🍹' },
    confetti: ['#ffd56b', '#17a2c7', '#ff7a59', '#ffffff'], snow: false,
  },
  birthday: {
    label: 'Aniversare AddFame', emoji: '🎂',
    colors: { from: '#2a145e', to: '#7a3cf0', accent: '#ffd56b', soft: '#f1eaff' },
    runner: { name: 'balonul', img: '/concurs/birthday/balon.webp', emoji: '🎈' },
    golden: { name: 'balonul de aur', img: '/concurs/birthday/balon-aur.webp', emoji: '🌟' },
    hidden: { name: 'felia de tort', img: '/concurs/birthday/tort.webp', emoji: '🍰' },
    banner: null, trophy: '/concurs/birthday/trofeu.webp', quizBox: '/concurs/birthday/intrebare.webp',
    gift: { closed: '/concurs/birthday/cadou.webp', emoji: '🎁' },
    confetti: ['#ffd56b', '#7a3cf0', '#ff5fa2', '#4ad6ff', '#ffffff'], snow: false,
  },
}

export const themeOf = (t?: string | null): ThemeInfo => THEMES[(t as ThemeKey)] || THEMES.christmas

/** Data de azi la București („YYYY-MM-DD”). */
export function roToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** Ziua calendaristică la București pentru un moment (timestamp de înscriere etc.). */
export function roDayOf(value: unknown): string | null {
  if (value == null || value === '') return null
  const d = value instanceof Date ? value : new Date(String(value))
  if (Number.isNaN(d.getTime())) return null
  return roToday(d)
}

/**
 * Offset-ul României pentru o zi (EET +02:00 iarna, EEST +03:00 vara).
 * Se citește la prânz UTC, departe de schimbarea orei.
 */
export function bucharestOffset(day: string): string {
  const utc = new Date(`${String(day).slice(0, 10)}T12:00:00Z`)
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(utc)
  const hh = Number(parts.find(p => p.type === 'hour')?.value)
  const mm = Number(parts.find(p => p.type === 'minute')?.value)
  const minutes = (hh * 60 + mm) - 12 * 60
  const sign = minutes >= 0 ? '+' : '-'
  const abs = Math.abs(minutes)
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
}

/** Miezul nopții la București pentru ziua `YYYY-MM-DD`, ca timestamp ISO. */
export function bucharestDayStart(day: string): string {
  const d = String(day).slice(0, 10)
  return `${d}T00:00:00${bucharestOffset(d)}`
}

/** Înscrierea e în ziua de start a concursului sau după, după calendarul României (nu UTC). */
export function signedUpOnOrAfter(createdAt: unknown, startsOn: string): boolean {
  const day = roDayOf(createdAt)
  const start = String(startsOn || '').slice(0, 10)
  return !!day && /^\d{4}-\d{2}-\d{2}$/.test(start) && day >= start
}

/**
 * Invitatul poate aduce puncte de concurs: e aprobat, are emailul confirmat, s-a înscris în perioada
 * concursului (ora României) și are poza, telefonul și un link real de Instagram sau TikTok.
 * Nu ține loc de profileMissing.
 */
export function referralAwardEligible(inf: any, opts: { emailConfirmed: boolean; startsOn: string }): boolean {
  if (!opts.emailConfirmed) return false
  if (!String(inf?.referred_by ?? '').trim()) return false
  if (inf?.approval_status !== 'approved') return false
  if (!referralProfileReady(inf)) return false
  return signedUpOnOrAfter(inf?.created_at, opts.startsOn)
}

export function addDays(day: string, n: number): string {
  const d = new Date(day + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function isDay(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v + 'T00:00:00Z'))
}

export function challengeDays(c: Pick<Challenge, 'starts_on' | 'ends_on'>): string[] {
  const out: string[] = []
  for (let d = c.starts_on; d <= c.ends_on && out.length < 120; d = addDays(d, 1)) out.push(d)
  return out
}

export type Phase = 'soon' | 'live' | 'ended'
export function phaseOf(c: Pick<Challenge, 'starts_on' | 'ends_on'>, today = roToday()): Phase {
  return today < c.starts_on ? 'soon' : today > c.ends_on ? 'ended' : 'live'
}

/** Câte zile consecutive (terminate azi sau ieri) din lista de zile. */
export function streakLength(days: string[], today = roToday()): number {
  const set = new Set(days)
  let d = set.has(today) ? today : addDays(today, -1)
  let n = 0
  while (set.has(d)) { n++; d = addDays(d, -1) }
  return n
}

/** Hash determinist (FNV-1a) → [0, 1). Folosit pentru locul globului și ziua spiridușului de aur. */
export function seeded(...parts: string[]): number {
  let h = 2166136261
  for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 1_000_000) / 1_000_000
}

/** Paginile pe care se poate ascunde globul, cu o etichetă pentru indiciu. */
export const HIDDEN_PAGES: { path: string; hint: string }[] = [
  { path: '/influencer/dashboard', hint: 'pe Dashboard' },
  { path: '/influencer/campaigns', hint: 'printre campanii' },
  { path: '/influencer/collaborations', hint: 'la Colaborări' },
  { path: '/influencer/profile', hint: 'în Profil' },
  { path: '/influencer/rewards', hint: 'la Recompense' },
  { path: '/influencer/inbox', hint: 'în Mesaje' },
  { path: '/influencer/media-kit', hint: 'în Media Kit' },
]

/** Unde e globul azi pentru un creator: pagina și poziția (procente din ecran). */
export function hiddenSpot(challengeId: string, influencerId: string, day: string) {
  const page = HIDDEN_PAGES[Math.floor(seeded(challengeId, influencerId, day, 'page') * HIDDEN_PAGES.length)]
  return {
    path: page.path,
    hint: page.hint,
    x: 6 + Math.round(seeded(challengeId, influencerId, day, 'x') * 80),
    y: 22 + Math.round(seeded(challengeId, influencerId, day, 'y') * 60),
  }
}

/** Ziua în care apare spiridușul de aur pentru un creator (o zi din concurs, aleasă pe creator). */
export function goldenDay(c: Pick<Challenge, 'id' | 'starts_on' | 'ends_on'>, influencerId: string): string {
  const days = challengeDays(c)
  return days[Math.floor(seeded(c.id, influencerId, 'golden') * days.length)] || c.starts_on
}

/** Puncte pentru cadoul zilei, între points și points_max, cu șanse mai mari la valori mici. */
export function rollGiftPoints(min: number, max: number | null, r: number): number {
  const hi = Math.max(min, max ?? min)
  if (hi === min) return min
  const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.55, 0.7, 0.85, 1]
  const weights = [20, 18, 16, 14, 11, 9, 6, 4, 2]
  const total = weights.reduce((s, w) => s + w, 0)
  let x = Math.max(0, Math.min(0.999999, r)) * total
  for (let i = 0; i < steps.length; i++) {
    if (x < weights[i]) return Math.round(min + steps[i] * (hi - min))
    x -= weights[i]
  }
  return min
}

export const fmtDay = (day: string) =>
  new Date(day + 'T12:00:00Z').toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', timeZone: 'UTC' })
