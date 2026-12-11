// Academia AddFame: tipuri comune, importul întrebărilor din text și afișarea simplă a conținutului unei lecții.

export type AcademyQuestion = { q: string; options: string[]; correct: number; explain?: string }

/** Pașii interactivi ai unei lecții, înainte de test. */
export type AcademyStep =
  | { type: 'concept'; title: string; what?: string; why?: string; bad?: string; good?: string; checklist?: string[] }
  | { type: 'choose'; prompt: string; a: string; b: string; better: 'a' | 'b'; explain?: string }
  | { type: 'exercise'; prompt: string; brief?: string; example?: string; why?: string }
  | { type: 'chapter'; label?: string; title: string; lead?: string; blocks: ChapterBlock[] }
  // Pași interactivi (provocări între capitole): nu se notează, dar se numără „din prima”.
  | { type: 'quiz'; label?: string; q: string; options: string[]; correct: number; explain?: string }
  | { type: 'sort'; prompt: string; left: string; right: string; items: { text: string; side: 'left' | 'right' }[]; explain?: string }
  | { type: 'calc'; title?: string; note?: string }
  | { type: 'spin'; title: string; items: string[]; note?: string }

/** Pașii care contează ca „provocare” (au un răspuns corect). */
export const CHALLENGE_TYPES = ['quiz', 'choose', 'sort'] as const

/**
 * Blocurile unui capitol (lecțiile Academy, ex. „Săptămâna 1”), afișate în ordinea din listă.
 * text: paragrafe (rând gol = paragraf nou, **bold**, „## ” = subtitlu, „> ” = casetă, „- ” = listă)
 */
export type ChapterBlock =
  | { k: 'text'; text: string }
  | { k: 'image'; url: string; caption?: string; tone?: '' | 'good' | 'bad' }
  | { k: 'images'; items: { url: string; caption?: string; tone?: '' | 'good' | 'bad' }[] }
  | { k: 'checklist'; title?: string; items: string[]; homework?: boolean }
  | { k: 'tip'; title?: string; text: string }
  | { k: 'quote'; text: string }
  | { k: 'cta'; label: string; href: string; note?: string }

export const CHAPTER_BLOCK_LABELS: Record<ChapterBlock['k'], string> = {
  text: 'Text', image: 'Imagine', images: 'Imagini alăturate', checklist: 'Checklist', tip: 'Casetă „Tip”', quote: 'Citat mare', cta: 'Buton',
}

/** O imagine sau un link dintr-o lecție: doar căi din site („/…”) sau https. */
export function safeLessonUrl(v: any): string {
  const u = String(v ?? '').trim()
  if (/^\/(?!\/)[^\s]*$/.test(u)) return u
  if (/^https:\/\/[^\s]+$/i.test(u)) return u
  return ''
}

function cleanBlock(b: any): ChapterBlock | null {
  const str = (v: any) => (v == null ? '' : String(v)).trim()
  const tone = (t: any) => (t === 'good' || t === 'bad' ? t : '') as '' | 'good' | 'bad'
  switch (b?.k) {
    case 'text': return str(b.text) ? { k: 'text', text: str(b.text) } : null
    case 'image': { const url = safeLessonUrl(b.url); return url ? { k: 'image', url, caption: str(b.caption), tone: tone(b.tone) } : null }
    case 'images': {
      const items = (Array.isArray(b.items) ? b.items : []).map((x: any) => ({ url: safeLessonUrl(x?.url), caption: str(x?.caption), tone: tone(x?.tone) })).filter((x: any) => x.url)
      return items.length ? { k: 'images', items } : null
    }
    case 'checklist': {
      const items = (Array.isArray(b.items) ? b.items : []).map(str).filter(Boolean)
      return items.length ? { k: 'checklist', title: str(b.title), items, homework: !!b.homework } : null
    }
    case 'tip': return str(b.text) ? { k: 'tip', title: str(b.title), text: str(b.text) } : null
    case 'quote': return str(b.text) ? { k: 'quote', text: str(b.text) } : null
    case 'cta': { const href = safeLessonUrl(b.href); return href && str(b.label) ? { k: 'cta', label: str(b.label), href, note: str(b.note) } : null }
    default: return null
  }
}

export type AcademyTier = 'bronze' | 'silver' | 'gold' | 'platinum'

/** Nivelurile de certificat: rama de pe poza de profil + bonusul de puncte. */
export const TIERS: Record<AcademyTier, { label: string; frame: string; bonus: number; bg: string; fg: string }> = {
  bronze:   { label: 'Bronze',   frame: '/academie/rama-bronze.webp',   bonus: 0,   bg: '#f6e4d6', fg: '#7a431b' },
  silver:   { label: 'Silver',   frame: '/academie/rama-silver.webp',   bonus: 25,  bg: '#eceff3', fg: '#46505e' },
  gold:     { label: 'Gold',     frame: '/academie/rama-gold.webp',     bonus: 50,  bg: '#fff1c2', fg: '#7a5200' },
  platinum: { label: 'Platinum', frame: '/academie/rama-platinum.webp', bonus: 100, bg: '#e9e4ff', fg: '#3b2a9e' },
}
export const TIER_ORDER: AcademyTier[] = ['bronze', 'silver', 'gold', 'platinum']
export function isTier(t: any): t is AcademyTier { return typeof t === 'string' && t in TIERS }

/** Nivelul după răspunsurile corecte de la prima încercare (20 din 20 = Platinum, 19 = Gold, 18 = Silver). */
export function tierFor(correct: number, total: number): AcademyTier {
  if (!total) return 'bronze'
  const p = correct / total
  if (p >= 1) return 'platinum'
  if (p >= 0.95) return 'gold'
  if (p >= 0.9) return 'silver'
  return 'bronze'
}

export function cleanSteps(raw: any): AcademyStep[] {
  if (!Array.isArray(raw)) return []
  const str = (v: any) => (v == null ? '' : String(v)).trim()
  const out: AcademyStep[] = []
  for (const s of raw) {
    if (s?.type === 'concept' && str(s.title)) out.push({ type: 'concept', title: str(s.title), what: str(s.what), why: str(s.why), bad: str(s.bad), good: str(s.good), checklist: Array.isArray(s.checklist) ? s.checklist.map(str).filter(Boolean) : [] })
    else if (s?.type === 'choose' && str(s.prompt) && str(s.a) && str(s.b)) out.push({ type: 'choose', prompt: str(s.prompt), a: str(s.a), b: str(s.b), better: s.better === 'a' ? 'a' : 'b', explain: str(s.explain) })
    else if (s?.type === 'exercise' && str(s.prompt)) out.push({ type: 'exercise', prompt: str(s.prompt), brief: str(s.brief), example: str(s.example), why: str(s.why) })
    else if (s?.type === 'quiz' && str(s.q) && Array.isArray(s.options) && s.options.map(str).filter(Boolean).length >= 2) {
      const options = s.options.map(str).filter(Boolean).slice(0, 4)
      const correct = Math.round(Number(s.correct))
      if (correct >= 0 && correct < options.length) out.push({ type: 'quiz', label: str(s.label), q: str(s.q), options, correct, explain: str(s.explain) })
    }
    else if (s?.type === 'sort' && str(s.prompt) && str(s.left) && str(s.right) && Array.isArray(s.items)) {
      const items = s.items.map((x: any) => ({ text: str(x?.text), side: x?.side === 'right' ? 'right' as const : 'left' as const })).filter((x: any) => x.text).slice(0, 10)
      if (items.length >= 2) out.push({ type: 'sort', prompt: str(s.prompt), left: str(s.left), right: str(s.right), items, explain: str(s.explain) })
    }
    else if (s?.type === 'calc') out.push({ type: 'calc', title: str(s.title), note: str(s.note) })
    else if (s?.type === 'spin' && str(s.title) && Array.isArray(s.items)) {
      const items = s.items.map(str).filter(Boolean).slice(0, 100)
      if (items.length >= 2) out.push({ type: 'spin', title: str(s.title), items, note: str(s.note) })
    }
    else if (s?.type === 'chapter' && str(s.title)) out.push({ type: 'chapter', label: str(s.label), title: str(s.title), lead: str(s.lead), blocks: (Array.isArray(s.blocks) ? s.blocks : []).map(cleanBlock).filter(Boolean) as ChapterBlock[] })
  }
  return out
}

export type AcademyLesson = {
  id: string
  position: number
  title: string
  summary: string | null
  badge_name: string | null
  minutes: number
  points: number
  body: string | null
  video_url: string | null
  questions: AcademyQuestion[]
  steps: AcademyStep[]
  pass_min: number
  published: boolean
  members_only?: boolean
  release_at?: string | null
  cover_url?: string | null
}

/** Poza de pe cardul lecției: cea aleasă în admin, altfel prima imagine din capitole. */
export function lessonCover(l: { cover_url?: string | null; steps?: any }): string | null {
  const own = safeLessonUrl(l.cover_url)
  if (own) return own
  for (const s of Array.isArray(l.steps) ? l.steps : []) {
    if (s?.type !== 'chapter' || !Array.isArray(s.blocks)) continue
    for (const b of s.blocks) {
      const u = b?.k === 'image' ? safeLessonUrl(b.url) : b?.k === 'images' ? safeLessonUrl(b.items?.[0]?.url) : ''
      if (u) return u
    }
  }
  return null
}

/** Câte răspunsuri corecte trebuie (pass_min 0 = 80% rotunjit în sus). */
export function passNeeded(passMin: number, total: number) {
  if (passMin > 0) return Math.min(passMin, total)
  return Math.ceil(total * 0.8)
}

/**
 * Importă întrebările dintr-un text lipit, în formatul:
 *   1. Întrebarea?
 *   A. Varianta
 *   B. Varianta
 *   ✅ Răspuns corect: B — explicație opțională
 */
export function parseQuestionsText(text: string): { questions: AcademyQuestion[]; errors: string[] } {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean)
  const questions: AcademyQuestion[] = []
  const errors: string[] = []
  let cur: { q: string; options: string[]; correct: number; explain?: string } | null = null
  const push = () => {
    if (!cur) return
    if (cur.options.length < 2) errors.push(`„${cur.q.slice(0, 60)}”: are mai puțin de 2 variante`)
    else if (cur.correct < 0 || cur.correct >= cur.options.length) errors.push(`„${cur.q.slice(0, 60)}”: lipsește răspunsul corect`)
    else questions.push(cur)
    cur = null
  }
  for (const line of lines) {
    const qm = line.match(/^(\d+)[.)]\s+(.+)$/)
    const om = line.match(/^([A-Da-d])[.)]\s+(.+)$/)
    const am = line.match(/^(?:✅\s*)?răspuns(?:ul)?\s+corect\s*:?\s*([A-Da-d])\b\s*(?:[—–-]\s*(.+))?$/i)
    if (am && cur) {
      cur.correct = am[1].toUpperCase().charCodeAt(0) - 65
      if (am[2]) cur.explain = am[2].trim()
    } else if (qm) {
      push()
      cur = { q: qm[2].trim(), options: [], correct: -1 }
    } else if (om && cur) {
      cur.options.push(om[2].trim())
    } else if (cur && cur.options.length === 0) {
      cur.q += ' ' + line
    }
  }
  push()
  return { questions, errors }
}

/** Linkul de video → adresa de încorporare (doar YouTube și Vimeo). */
export function videoEmbed(url: string | null | undefined): string | null {
  const u = String(url || '').trim()
  if (!u) return null
  let m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/i)
  if (m) return `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i)
  if (m) return `https://player.vimeo.com/video/${m[1]}`
  return null
}

/** Conținutul lecției: rând gol = paragraf nou, **bold**, „## ” = subtitlu, „> ” = casetă de atenție, „- ” = listă. */
export type BodyBlock = { kind: 'p' | 'note' | 'list' | 'h'; parts: { text: string; bold: boolean }[][] }

function inline(s: string) {
  const out: { text: string; bold: boolean }[] = []
  s.split(/(\*\*[^*]+\*\*)/g).forEach(chunk => {
    if (!chunk) return
    if (chunk.startsWith('**') && chunk.endsWith('**') && chunk.length > 4) out.push({ text: chunk.slice(2, -2), bold: true })
    else out.push({ text: chunk, bold: false })
  })
  return out
}

export function parseBody(body: string | null | undefined): BodyBlock[] {
  const blocks: BodyBlock[] = []
  String(body || '').replace(/\r/g, '').split(/\n\s*\n/).forEach(raw => {
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean)
    if (!lines.length) return
    if (lines.length === 1 && /^##\s+/.test(lines[0])) blocks.push({ kind: 'h', parts: [inline(lines[0].replace(/^##\s+/, ''))] })
    else if (lines.every(l => /^[-•]\s+/.test(l))) blocks.push({ kind: 'list', parts: lines.map(l => inline(l.replace(/^[-•]\s+/, ''))) })
    else if (lines[0].startsWith('>')) blocks.push({ kind: 'note', parts: [inline(lines.map(l => l.replace(/^>\s?/, '')).join(' '))] })
    else blocks.push({ kind: 'p', parts: [inline(lines.join(' '))] })
  })
  return blocks
}

/** Lecțiile care au deja numărul în titlu („Săptămâna 2 · …”) nu mai primesc „Lecția N ·” în față. */
export function lessonName(position: number, title: string): { prefix: string; short: string } {
  const m = String(title || '').match(/^((?:Săptămâna|Lecția|Modulul)\s*\d+)\b/i)
  return m ? { prefix: '', short: m[1] } : { prefix: `Lecția ${position} · `, short: `Lecția ${position}` }
}
