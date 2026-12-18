// Reguli pure pentru votarea publică: ce emailuri și telefoane acceptăm și cum le aducem la o formă unică.
// Folosite pe server (și în teste). Scopul: o persoană = un vot.

/** Doar furnizori mari, la care un cont nou cere de obicei telefon: fără emailuri temporare sau domenii proprii. */
export const ALLOWED_EMAIL_DOMAINS = [
  'gmail.com', 'googlemail.com',
  'yahoo.com', 'yahoo.ro', 'ymail.com',
  'icloud.com', 'me.com',
  'outlook.com', 'hotmail.com', 'live.com',
] as const

export type EmailCheck = { ok: true; email: string; norm: string } | { ok: false; error: string }

/**
 * Validează și normalizează emailul:
 *  - Gmail: fără puncte și fără „+ceva” (ana.pop+1@gmail.com → anapop@gmail.com); googlemail = gmail
 *  - Outlook / Hotmail / Live / iCloud / Me: fără „+ceva”
 *  - Yahoo: adresele de unică folosință „nume-cuvant@yahoo.com” → „nume@yahoo.com”
 */
export function checkVoteEmail(input: unknown): EmailCheck {
  const email = String(input ?? '').trim().toLowerCase()
  const m = /^([^\s@]+)@([^\s@]+\.[^\s@]+)$/.exec(email)
  if (!m || email.length > 120) return { ok: false, error: 'Adresa de email nu pare corectă.' }
  let [, local, domain] = m
  if (!(ALLOWED_EMAIL_DOMAINS as readonly string[]).includes(domain)) {
    return { ok: false, error: 'Te rugăm să folosești o adresă Gmail, Yahoo, iCloud sau Outlook.' }
  }
  if (domain === 'googlemail.com') domain = 'gmail.com'
  if (domain === 'gmail.com') local = local.split('+')[0].replace(/\./g, '')
  else if (domain.startsWith('yahoo') || domain === 'ymail.com') local = local.split('-')[0]
  else local = local.split('+')[0]
  if (!local || !/^[a-z0-9._-]+$/.test(local)) return { ok: false, error: 'Adresa de email nu pare corectă.' }
  return { ok: true, email, norm: `${local}@${domain}` }
}

export type PhoneCheck = { ok: true; norm: string } | { ok: false; error: string }

/** Telefon mobil din România (+40 7…) sau Republica Moldova (+373 6…/7…), adus la forma +40… / +373…. */
export function checkVotePhone(input: unknown): PhoneCheck {
  const bad: PhoneCheck = { ok: false, error: 'Scrie un număr de mobil valid (ex. 0712 345 678).' }
  let d = String(input ?? '').replace(/[^\d+]/g, '')
  if (d.startsWith('+')) d = d.slice(1)
  else if (d.startsWith('00')) d = d.slice(2)
  d = d.replace(/\D/g, '')
  let norm = ''
  if (/^07\d{8}$/.test(d)) norm = '+40' + d.slice(1)
  else if (/^407\d{8}$/.test(d)) norm = '+' + d
  else if (/^373[67]\d{7}$/.test(d)) norm = '+' + d
  else if (/^0[67]\d{7}$/.test(d)) norm = '+373' + d.slice(1)
  else return bad
  const national = norm.startsWith('+40') ? norm.slice(4) : norm.slice(5)
  if (/^(\d)\1+$/.test(national.slice(1))) return bad                     // 0777777777
  if (/(0123456|1234567|2345678|3456789|9876543)/.test(national)) return bad // 0712345678
  return { ok: true, norm }
}

/** Votarea e deschisă: pornită din admin și înainte de termen. */
export function awardOpen(a: { enabled?: boolean | null; ends_at?: string | null }, now = new Date()): boolean {
  return !!a?.enabled && !!a?.ends_at && new Date(a.ends_at).getTime() > now.getTime()
}
