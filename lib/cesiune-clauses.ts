// Textul clauzelor din contractul de cesiune, pe versiuni.
// Un contract semnat se afișează mereu cu versiunea pe care a semnat-o creatorul (cesiune_contracts.clauses_version).
//   v1 — cesiune 6 luni (textul inițial)
//   v2 — cesiune pe întreaga durată de protecție; publicitate plătită (ads) 6 luni; drepturi și pentru brand + parteneri;
//        acord pentru imagine, nume și voce
//   v3 — ca v2 + creatorul își păstrează postarea pe profil și o poate folosi în portofoliu
//   v4 — ca v3 + cesiunea prevalează asupra clauzelor de drepturi din contractele de colaborare
//   v5 — ca v4; la contractele generate automat la acceptarea în campanie (ads_months setat):
//        reclame plătite pe durata campaniei (de ex. 12 luni), pe teritoriul României, și acord pentru modificarea
//        Înregistrării sub orice formă, cu respectarea drepturilor morale. Remunerația poate fi și onorariul colaborării.
//   v8 — ca v7, Art. 5 doar: „Remunerația constă în primirea produsului sau a serviciului respectiv.”
//   v9 — ca v8, dar Art. 5 numește produsul/serviciul scris de admin (remuneration_text sau product_name), dacă există.
//   v7 — ca v6, dar Ads pe orice platformă aleasă de brand și fără valoarea/remunerația completată din campanie.
//   v6 — modelul nou (lib/cesiune-v6.ts): Beneficiar este brandul, AddFame doar intermediar; utilizare organică și ads
//        pe durata campaniei (de ex. 12 luni) de la prima publicare, pe teritoriul României; drept de modificare detaliat.

/** Versiunea curentă a textului (cea arătată la semnare). */
export const CESIUNE_CLAUSES_VERSION = 9

/**
 * Contract de cesiune generat automat la acceptarea în campanie (SQL 75) — OPRIT (SQL 78).
 * Contractele se trimit acum doar din admin; campania nu mai cere și nu mai blochează nimic pentru semnare.
 */
export const AUTO_CONTRACT_IN_CAMPAIGN = false

/** Versiunea arătată la semnare pentru un contract anume: v6 cere un brand (beneficiarul), altfel v5. */
export const signingVersionFor = (c: { brand_name?: string | null }) =>
  String(c.brand_name || '').trim() ? CESIUNE_CLAUSES_VERSION : 5

/** Luni în care clipul poate rula ca reclamă plătită (v2). */
export const ADS_MONTHS = 6

export interface CesiuneBrand {
  brand_name?: string | null; brand_cui?: string | null; brand_reg_com?: string | null
  /** luni de reclame plătite; setat la contractele generate automat din campanie (altfel ADS_MONTHS) */
  ads_months?: number | null
  /** teritoriul reclamelor plătite (ex. „României”); null = fără limitare */
  ads_territory?: string | null
}

/** Opțiunile de luni pentru Ads din admin. */
export const ADS_MONTHS_OPTIONS = [1, 2, 3, 6, 9, 12, 18, 24] as const

const MONTHS_WORDS: Record<number, string> = { 3: 'trei', 6: 'șase', 12: 'douăsprezece', 18: 'optsprezece', 24: 'douăzeci și patru' }
/** Lunile de reclame plătite pentru un contract. */
export const adsMonthsOf = (c: { ads_months?: number | null }) => (Number(c.ads_months) > 0 ? Number(c.ads_months) : ADS_MONTHS)

/**
 * Remunerația: produs/voucher primit (în natură) sau onorariul colaborării din campanie (v5+).
 * Un contract semnat pe o versiune mai veche rămâne mereu cu textul în natură, cum l-a semnat.
 */
export const remunerationMode = (c: { product_name?: string | null; status?: string | null; clauses_version?: number | null }): 'product' | 'fee' => {
  if (String(c.product_name || '').trim()) return 'product'
  const version = c.status === 'signed' ? (c.clauses_version ?? 1) : CESIUNE_CLAUSES_VERSION
  return version >= 5 ? 'fee' : 'product'
}

export function brandIdentity(c: CesiuneBrand): string {
  const name = (c.brand_name || '').trim()
  if (!name) return 'brandul partener al campaniei'
  const ids = [c.brand_cui && `CUI ${c.brand_cui}`, c.brand_reg_com && `Reg. Com. ${c.brand_reg_com}`].filter(Boolean).join(', ')
  return ids ? `${name} (${ids})` : name
}

/** Eticheta scurtă a cesiunii, pentru liste (admin). */
export const cesiuneLabel = (version?: number | null, adsMonths?: number | null) =>
  (version ?? 1) >= 6 ? `Cesiune brand · organic + ads ${adsMonthsOf({ ads_months: adsMonths })} luni` :
  (version ?? 1) >= 2 ? `Cesiune definitivă · ads ${adsMonthsOf({ ads_months: adsMonths })} luni` : 'Cesiune 6 luni'

/**
 * Art. 7 — Durata și întinderea cesiunii (v2+). Fiecare element e un alineat, numerotat de la (1).
 * `version` = versiunea semnată (implicit cea curentă); v3 adaugă alineatul despre postarea creatorului.
 */
export function art7Clauses(c: CesiuneBrand, version: number = CESIUNE_CLAUSES_VERSION): string[] {
  const brand = brandIdentity(c)
  const months = adsMonthsOf(c)
  const words = MONTHS_WORDS[months] ? ` (${MONTHS_WORDS[months]})` : ''
  const territory = version >= 5 && c.ads_territory ? `, pe teritoriul ${c.ads_territory},` : ''
  const out = [
    `Autorul cedează drepturile patrimoniale prevăzute la Art. 2 pe întreaga durată de protecție a drepturilor patrimoniale de autor prevăzută de lege, începând cu data semnării prezentului contract.`,
    `Prin excepție de la alin. (1), utilizarea Înregistrării în publicitate plătită (ads), adică în reclame sponsorizate sau promovate contra cost pe Meta (Facebook, Instagram), TikTok, YouTube, Google sau pe alte platforme, este permisă${territory} pe o durată de ${months}${words} luni de la data semnării. După expirarea acestei perioade, Înregistrarea poate fi folosită în continuare, fără limită de timp, numai în mod organic (postări pe paginile și conturile proprii, site, newsletter, materiale de prezentare), fără a fi promovată contra cost. Prelungirea perioadei de publicitate plătită se poate face numai prin act adițional.`,
    `Drepturile cedate prin prezentul contract pot fi exercitate, în aceleași limite și pe aceleași durate prevăzute la alin. (1) și (2), și de ${brand}, precum și de partenerii acestuia (distribuitori, rețele de magazine, agenții de publicitate și alte entități care promovează sau comercializează produsele brandului), exclusiv pentru promovarea brandului și a produselor sale.`,
    `Prin semnarea prezentului contract, Autorul își dă acordul expres ca Beneficiarul să transmită drepturile cedate către brandul partener și către partenerii acestuia, în limitele și pe duratele prevăzute la alin. (1) – (3), fără a fi necesar un alt acord sau o altă remunerație.`,
    `Autorul își dă acordul ca imaginea, numele și vocea sa, astfel cum apar în Înregistrare, să fie folosite de Beneficiar, de brandul partener și de partenerii acestuia, în legătură cu Înregistrarea și în aceleași limite și pe aceleași durate prevăzute la alin. (1) – (3).`,
  ]
  if (version >= 3) out.push(
    `Prin excepție de la caracterul exclusiv al cesiunii, Autorul își poate păstra postarea cu Înregistrarea pe propriile conturi de social media, fără limită de timp, și poate folosi Înregistrarea în portofoliul său personal (prezentări către alți potențiali parteneri), fără a o ceda sau licenția altui brand și fără a o folosi în reclame plătite.`,
  )
  if (version >= 5 && Number(c.ads_months) > 0) out.push(
    `Autorul își dă acordul ca Beneficiarul, brandul partener și partenerii acestuia să modifice și să adapteze Înregistrarea sub orice formă, fără a fi necesar un acord prealabil pentru fiecare modificare: montaj, scurtare, decupare, redimensionare, subtitrare, traducere, adăugare de text, grafică, muzică sau voce, combinarea cu alte materiale și realizarea de variante noi pentru reclame. Modificările se fac cu respectarea drepturilor morale ale Autorului, care potrivit legii nu pot fi cedate, fără a aduce atingere onoarei sau reputației sale.`,
  )
  if (version >= 4) out.push(
    `Prezentul contract reglementează în mod complet drepturile asupra Înregistrării și prevalează asupra oricăror prevederi anterioare sau concurente privind aceste drepturi, inclusiv asupra clauzelor privind drepturile de proprietate intelectuală din contractele de colaborare generate pe platforma AddFame pentru aceeași campanie.`,
  )
  return out
}
