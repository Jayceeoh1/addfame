// Înscrieri și durata campaniei (SQL 77).
//   deadline  = până când se pot înscrie influencerii
//   work_days = câte zile rulează campania după închiderea înscrierilor
// Finalul campaniei = deadline + work_days. Campaniile vechi (fără work_days) primesc 14 zile.

export const DEFAULT_WORK_DAYS = 14
const DAY = 86_400_000

type C = { deadline?: string | null; work_days?: number | null; enroll_days?: number | null }

export const workDaysOf = (c: C) => (Number(c.work_days) > 0 ? Number(c.work_days) : DEFAULT_WORK_DAYS)

/** Momentul în care se închid înscrierile (sfârșitul zilei, dacă deadline e doar o dată). */
export function enrollEnd(c: C): Date | null {
  if (!c.deadline) return null
  const s = String(c.deadline)
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59` : s)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Finalul campaniei: închiderea înscrierilor + zilele de realizare. */
export function campaignEnd(c: C): Date | null {
  const e = enrollEnd(c)
  return e ? new Date(e.getTime() + workDaysOf(c) * DAY) : null
}

export const enrollmentOpen = (c: C, now = new Date()) => {
  const e = enrollEnd(c)
  return !e || e.getTime() > now.getTime()
}

/** Totalul de zile afișat în formular (înscrieri + realizare). */
export const totalDays = (enroll: number, work: number) => enroll + work

/** Ce colaborări contează ca „încă în lucru” (campania nu se închide singură cât timp există). */
export const OPEN_COLLAB_STATUSES = ['ACTIVE']

/**
 * Campania se poate închide automat?
 *  - a trecut finalul campaniei, sau
 *  - nu mai sunt locuri / s-au închis înscrierile, există cel puțin o colaborare finalizată și niciuna în lucru.
 */
export function shouldAutoComplete(
  c: C & { max_influencers?: number | null },
  counts: { completed: number; open: number; accepted: number },
  now = new Date(),
): 'ended' | 'all_done' | null {
  const end = campaignEnd(c)
  if (end && end.getTime() <= now.getTime()) return 'ended'
  const full = Number(c.max_influencers) > 0 && counts.accepted >= Number(c.max_influencers)
  if ((full || !enrollmentOpen(c, now)) && counts.completed > 0 && counts.open === 0) return 'all_done'
  return null
}

/** Salvează zilele de înscriere și de realizare (ignoră dacă SQL 77 nu e rulat încă). */
export async function saveTimeline(sb: any, campaignId: string | null | undefined, enrollDays?: number | null, workDays?: number | null) {
  if (!campaignId) return
  const e = Math.round(Number(enrollDays)), w = Math.round(Number(workDays))
  const patch: Record<string, number> = {}
  if (e >= 1 && e <= 365) patch.enroll_days = e
  if (w >= 1 && w <= 365) patch.work_days = w
  if (!Object.keys(patch).length) return
  try { await sb.from('campaigns').update(patch).eq('id', campaignId) } catch { /* coloanele lipsesc încă */ }
}
