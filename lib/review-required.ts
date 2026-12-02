// Verificarea materialului înainte de postare (setare pe campanie, aleasă de brand la creare).
//   true  = influencerul trimite videoclipul pentru verificare și postează doar după aprobarea brandului
//   false = influencerul postează direct; nu vede deloc încărcarea materialului
//   null  = campanii create înainte de setare: încărcarea e opțională (ca până acum)
// Coloana vine din SQL 73. Până e rulat, salvarea ei eșuează silențios, iar restul campaniei se salvează normal.

export type ReviewRequired = boolean | null

export const REVIEW_OPTIONS: { v: boolean; icon: string; title: string; desc: string }[] = [
  { v: true, icon: '👀', title: 'Vreau să văd materialul înainte de postare', desc: 'Influencerul îți trimite videoclipul pentru verificare și postează doar după ce îl aprobi.' },
  { v: false, icon: '🚀', title: 'Influencerul postează direct', desc: 'Fără verificare înainte. Vezi postarea când îți trimite linkul.' },
]

export const reviewLabel = (v: ReviewRequired) =>
  v === true ? 'Da: verifici materialul înainte de postare' : v === false ? 'Nu: influencerul postează direct' : 'Opțional'

/** Text pentru influencer, în pagina campaniei / colaborării. */
export const reviewInfluencerNote = (v: ReviewRequired) =>
  v === true ? 'Brandul vrea să vadă materialul înainte să-l postezi.'
  : v === false ? 'Postezi direct, fără verificare înainte.' : null

/** Salvează alegerea pe campanie. Nu aruncă eroare dacă SQL 73 nu a fost încă rulat. */
export async function saveReviewRequired(sb: any, campaignId: string | null | undefined, value: ReviewRequired) {
  if (!campaignId || typeof value !== 'boolean') return
  try { await sb.from('campaigns').update({ review_required: value }).eq('id', campaignId) } catch { /* coloana lipsește încă */ }
}

/** Influencerul poate încărca materialul? (false = brandul a ales „postează direct”) */
export const canUploadMaterial = (v: ReviewRequired) => v !== false

/** Postarea e blocată până la aprobare? */
export const mustWaitApproval = (v: ReviewRequired, draftStatus: string | null | undefined) =>
  v === true ? draftStatus !== 'approved'
  : draftStatus === 'pending' || draftStatus === 'changes_requested'
