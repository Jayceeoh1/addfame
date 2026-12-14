// Contractul de cesiune v6 — modelul AddFame „Cesiunea drepturilor patrimoniale de autor și utilizare publicitară”.
// Părțile sunt creatorul (Autor – Cedent) și brandul campaniei (Beneficiar – Cesionar);
// ADD FAME DIGITAL S.R.L. este doar intermediar (platforma prin care se generează contractul).
// Textul e folosit identic pe pagina de semnare și în PDF.

export const CESIUNE_V6 = 6

export interface CesiuneV6Data {
  contract_number?: string | null
  created_at?: string | null
  campaign_title?: string | null
  influencer_name?: string | null
  influencer_email?: string | null
  influencer_cnp?: string | null
  influencer_ci_serie?: string | null
  influencer_ci_numar?: string | null
  influencer_address?: string | null
  brand_name?: string | null
  brand_cui?: string | null
  brand_address?: string | null
  brand_representative?: string | null
  platforms?: string | null
  ads_months?: number | null
  ads_territory?: string | null
  remuneration_text?: string | null
  product_name?: string | null
  product_value_lei?: number | null
}

export type V6Block = string | { bullets: string[] }
export interface V6Article { title: string; body: V6Block[] }

const t = (v?: string | null) => String(v ?? '').trim()

/** Un contract nou primește textul v6 doar dacă are un brand (beneficiarul); altfel rămâne pe modelul vechi. */
export const usesV6 = (c: { brand_name?: string | null }) => !!t(c.brand_name)

export const v6Months = (c: { ads_months?: number | null }) => (Number(c.ads_months) > 0 ? Number(c.ads_months) : 12)

export function v6Title() {
  return 'CONTRACT DE CESIUNE A DREPTURILOR PATRIMONIALE DE AUTOR ȘI UTILIZARE PUBLICITARĂ'
}

/** Produsul/serviciul primit, așa cum l-a scris adminul (fără punct final). */
export const v6Product = (c: CesiuneV6Data) => (t(c.remuneration_text) || t(c.product_name)).replace(/[.\s]+$/, '')

/** Remunerația convenită, așa cum apare în Art. 5. */
export function v6Remuneration(c: CesiuneV6Data): { agreed: string; value: string } {
  const agreed = t(c.remuneration_text) || (t(c.product_name) ? `produs: ${t(c.product_name)}` : 'conform ofertei campaniei acceptate prin AddFame.ro')
  const v = Number(c.product_value_lei)
  const value = v > 0 ? `${v.toLocaleString('ro-RO')} lei` : 'conform ofertei campaniei acceptate prin AddFame.ro'
  return { agreed, value }
}

/**
 * Identificarea Autorului. `redacted` = PDF trimis în afara AddFame (fără CNP, buletin, adresă, e-mail).
 */
export function v6AuthorLine(c: CesiuneV6Data, redacted = false): string {
  const name = t(c.influencer_name) || '[numele complet]'
  if (redacted) return `Dl./Dna. ${name} (datele de identificare și de contact sunt păstrate de AddFame.ro), denumit(ă) în continuare Autor.`
  const parts = [
    `Dl./Dna. ${name}`,
    `CNP ${t(c.influencer_cnp) || '[CNP]'}`,
    `CI seria ${t(c.influencer_ci_serie) || '[serie]'}, nr. ${t(c.influencer_ci_numar) || '[număr]'}`,
    `domiciliat(ă) în ${t(c.influencer_address) || '[adresă]'}`,
    `e-mail ${t(c.influencer_email) || '[e-mail]'}`,
  ]
  return `${parts.join(', ')}, denumit(ă) în continuare Autor.`
}

export function v6BrandLine(c: CesiuneV6Data): string {
  const bits = [t(c.brand_name)]
  if (t(c.brand_address)) bits.push(`cu sediul în ${t(c.brand_address)}`)
  if (t(c.brand_cui)) bits.push(`CUI ${t(c.brand_cui)}`)
  bits.push(`reprezentată prin ${t(c.brand_representative) || 'reprezentantul său legal'}`)
  return `${bits.join(', ')}, denumită în continuare Beneficiar.`
}

/** Articolele 1–8. */
/**
 * Articolele 1–8.
 *   v6: platformele din campanie + remunerația completată din campanie (produs/valoare).
 *   v7: Ads pe orice platformă aleasă de Beneficiar; fără rândurile cu remunerația convenită și valoarea ei.
 *   v8: ca v7, iar Art. 5 are o singură frază: „Remunerația constă în primirea produsului sau a serviciului respectiv.”
 *   v9: ca v8, dar dacă adminul a scris produsul, Art. 5 îl numește: „Remunerația constă în primirea produsului: X.”
 */
export function v6Articles(c: CesiuneV6Data, opts: { redacted?: boolean; version?: number | null } = {}): V6Article[] {
  const v7 = (opts.version ?? 9) >= 7
  const v8 = (opts.version ?? 9) >= 8
  const v9 = (opts.version ?? 9) >= 9
  const months = v6Months(c)
  const territory = t(c.ads_territory) || 'României'
  const campaign = t(c.campaign_title) || 'stabilite prin AddFame.ro'
  const platforms = t(c.platforms) || 'platformele stabilite în cadrul campaniei'
  const r = v6Remuneration(c)
  return [
    { title: 'Art. 1. Părțile contractante', body: [
      `Autor – Cedent: ${v6AuthorLine(c, opts.redacted)}`,
      `Beneficiar – Cesionar: ${v6BrandLine(c)}`,
      'Contractul este generat prin intermediul platformei AddFame.ro, administrată de ADD FAME DIGITAL S.R.L., în calitate de intermediar, fără ca aceasta să dobândească statutul de parte în prezentul contract de cesiune.',
    ] },
    { title: 'Art. 2. Obiectul contractului', body: [
      `Prezentul contract are ca obiect realizarea materialelor aferente campaniei ${campaign} și cesiunea exclusivă către Beneficiar a drepturilor patrimoniale de autor asupra acestora, în limitele stabilite contractual.`,
      'Cesiunea include drepturile de reproducere, distribuire, comunicare publică, publicare, republicare, adaptare și utilizare comercială și publicitară a materialelor.',
      'Autorul își exprimă acordul pentru utilizarea imaginii, numelui și vocii sale, astfel cum acestea apar în materialele realizate.',
    ] },
    { title: 'Art. 3. Durata, teritoriul și modalitățile de utilizare', body: [
      `Beneficiarul dobândește dreptul de utilizare organică și în campanii de publicitate plătită (Ads) pentru o perioadă de ${months === 1 ? 'o lună' : `${months} luni`} de la prima publicare a fiecărui material, pe teritoriul ${territory}.`,
      v7
        ? 'Platforme autorizate: orice platformă online și de publicitate aleasă de Beneficiar.'
        : `Platforme autorizate: ${platforms}.`,
      'Beneficiarul poate utiliza materialele fără limitarea numărului de reclame, afișări, variante publicitare sau a bugetului investit, fără plata unei remunerații suplimentare, în limitele contractului și ale legislației aplicabile.',
      'Materialele pot fi puse la dispoziția agențiilor și colaboratorilor Beneficiarului, exclusiv în scopul promovării acestuia.',
      'Prelungirea perioadei de utilizare necesită acordul scris al părților.',
    ] },
    { title: 'Art. 4. Dreptul de modificare și adaptare', body: [
      'Autorul acordă Beneficiarului dreptul expres de a modifica, edita, adapta și transforma materialele sub orice formă tehnică sau creativă, fără a solicita aprobarea prealabilă pentru fiecare modificare.',
      'Aceste drepturi includ, fără a se limita la:',
      { bullets: [
        'Scurtarea, decuparea, remontarea și redimensionarea materialelor;',
        'Adăugarea, eliminarea sau înlocuirea muzicii;',
        'Utilizarea materialelor cu sau fără fundal muzical;',
        'Extragerea, izolarea, curățarea, prelucrarea și reconfigurarea sunetului original;',
        'Păstrarea și prelucrarea vocii originale;',
        'Adăugarea subtitrărilor, textelor, logo-urilor și elementelor grafice;',
        'Eliminarea sau înlocuirea ofertelor și codurilor promoționale expirate;',
        'Combinarea cu alte materiale și realizarea unor versiuni publicitare derivate.',
      ] },
      'Toate modificările sunt permise cu condiția să nu schimbe înțelesul mesajului original, să nu atribuie Autorului afirmații pe care acesta nu le-a făcut și să nu aducă atingere imaginii, demnității, reputației sau drepturilor sale morale.',
      'Adaptările efectuate în aceste limite nu presupun o remunerație suplimentară.',
    ] },
    { title: 'Art. 5. Remunerația Autorului', body: v8
      ? [v9 && v6Product(c)
          ? `Remunerația constă în primirea produsului: ${v6Product(c)}.`
          : 'Remunerația constă în primirea produsului sau a serviciului respectiv.']
      : [
      'Remunerația aferentă realizării materialelor și cesiunii drepturilor patrimoniale constă în produsul, serviciul, voucherul și/sau suma stabilită în cadrul campaniei acceptate prin AddFame.ro.',
        ...(v7 ? [] : [`Remunerație convenită: ${r.agreed}.`, `Valoarea remunerației: ${r.value}.`]),
        'Aceasta acoperă realizarea materialelor și drepturile de utilizare prevăzute în prezentul contract, sub rezerva drepturilor imperative prevăzute de lege.',
        'Primirea remunerației în natură va fi confirmată după recepționarea efectivă.',
      ] },
    { title: 'Art. 6. Garanțiile Autorului', body: [
      'Autorul garantează originalitatea materialelor și faptul că deține drepturile necesare pentru cesiunea acestora.',
      'Autorul se obligă să respecte brief-ul campaniei, termenele de livrare și legislația privind comunicările comerciale.',
      'Muzica și celelalte elemente aparținând terților trebuie să permită utilizarea comercială. Beneficiarul are dreptul să elimine sau să înlocuiască elementele care prezintă restricții, fiind responsabil pentru drepturile asupra elementelor adăugate ulterior.',
      'Autorul nu poate cesiona aceleași materiale către alte branduri pe durata cesiunii, dar le poate păstra pe propriile conturi și în portofoliul personal.',
    ] },
    { title: 'Art. 7. Modificarea și încetarea contractului', body: [
      'Contractul poate fi modificat prin acordul scris al părților și încetează la expirarea duratei convenite, prin acordul părților sau în condițiile prevăzute de lege.',
      'La expirarea perioadei contractuale, Beneficiarul va înceta utilizarea comercială și publicitară a materialelor, în lipsa unei prelungiri convenite în scris.',
    ] },
    { title: 'Art. 8. Dispoziții finale', body: [
      'Prezentul contract este guvernat de legislația română, inclusiv Legea nr. 8/1996 privind dreptul de autor și drepturile conexe.',
      'Contractul poate fi semnat electronic, în conformitate cu Legea nr. 214/2024 și Regulamentul european eIDAS.',
      'Prin semnare, părțile confirmă că au citit, au înțeles și acceptă integral condițiile contractuale.',
    ] },
  ]
}
