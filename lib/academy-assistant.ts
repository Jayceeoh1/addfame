// „Asistentul tău virtual” din Academie: feedback AI la clipuri, pentru Academy Members.
// Funcții pure (limite, luna curentă, curățarea răspunsului AI), folosite de ruta API și de pagină.

export const ASSISTANT_MONTHLY_CREDITS = 15
export const ASSISTANT_MAX_FRAMES = 12
export const ASSISTANT_MIN_FRAMES = 3
/** O imagine trimisă (data URL JPEG). 12 cadre × 260 KB rămân sub limita de 4,5 MB a unei cereri pe Vercel. */
export const ASSISTANT_MAX_FRAME_CHARS = 260_000

export const GOALS: Record<string, string> = {
  ugc: 'Clip UGC pentru un brand (reclamă)',
  collab: 'Reel / TikTok de colaborare cu un brand',
  own: 'Conținut propriu (creștere, comunitate)',
}
export const PLATFORMS: Record<string, string> = {
  reels: 'Instagram Reels',
  tiktok: 'TikTok',
  stories: 'Instagram Stories',
}

export type Status = 'bine' | 'atentie' | 'problema'
export type AssistantResult = {
  nota: number
  verdict: string
  hook: { nota: number; ce_merge: string; de_imbunatatit: string }
  sectiuni: { titlu: string; stare: Status; comentariu: string }[]
  top3: string[]
  hook_alternative: string[]
  lauda: string
}

/** Începutul lunii curente, ora României, ca ISO (creditele se resetează pe 1 ale lunii). */
export function monthStartISO(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit' }).formatToParts(now)
  const y = Number(parts.find(p => p.type === 'year')?.value)
  const m = Number(parts.find(p => p.type === 'month')?.value)
  // Miezul nopții de 1 ale lunii la București: încercăm +02:00 și +03:00 (ora de vară) și alegem varianta care cade în luna corectă.
  for (const off of ['+02:00', '+03:00']) {
    const d = new Date(`${y}-${String(m).padStart(2, '0')}-01T00:00:00${off}`)
    const chk = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d)
    if (chk.find(p => p.type === 'day')?.value === '01' && chk.find(p => p.type === 'hour')?.value === '00') return d.toISOString()
  }
  return new Date(`${y}-${String(m).padStart(2, '0')}-01T00:00:00+02:00`).toISOString()
}

export function isFrame(v: any): v is string {
  return typeof v === 'string' && v.startsWith('data:image/jpeg;base64,') && v.length <= ASSISTANT_MAX_FRAME_CHARS && /^[A-Za-z0-9+/=]+$/.test(v.slice(23))
}

const clip = (v: any, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
const note = (v: any) => Math.max(1, Math.min(10, Math.round(Number(v) || 0))) || 1

/** Scoate JSON-ul din răspunsul AI și îl aduce la forma așteptată; null dacă nu se poate. */
export function cleanResult(text: string): AssistantResult | null {
  const s = String(text || '')
  const a = s.indexOf('{'); const b = s.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  let j: any
  try { j = JSON.parse(s.slice(a, b + 1)) } catch { return null }
  if (!j || typeof j !== 'object') return null
  const st = (v: any): Status => (v === 'bine' || v === 'problema' ? v : 'atentie')
  const r: AssistantResult = {
    nota: note(j.nota),
    verdict: clip(j.verdict, 300),
    hook: { nota: note(j.hook?.nota), ce_merge: clip(j.hook?.ce_merge, 400), de_imbunatatit: clip(j.hook?.de_imbunatatit, 400) },
    sectiuni: (Array.isArray(j.sectiuni) ? j.sectiuni : []).slice(0, 8)
      .map((x: any) => ({ titlu: clip(x?.titlu, 60), stare: st(x?.stare), comentariu: clip(x?.comentariu, 500) }))
      .filter((x: any) => x.titlu && x.comentariu),
    top3: (Array.isArray(j.top3) ? j.top3 : []).map((x: any) => clip(x, 300)).filter(Boolean).slice(0, 3),
    hook_alternative: (Array.isArray(j.hook_alternative) ? j.hook_alternative : []).map((x: any) => clip(x, 200)).filter(Boolean).slice(0, 3),
    lauda: clip(j.lauda, 300),
  }
  if (!r.verdict || r.top3.length === 0) return null
  return r
}
