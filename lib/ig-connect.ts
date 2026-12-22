'use client'
// Pornește conectarea Instagram. Pe site și în aplicația Android (Chrome) merge direct.
// În aplicația de iPhone, pagina de login Instagram nu se deschide în aplicație, așa că o deschidem în Safari
// cu un bilet semnat; când utilizatorul revine în aplicație, reîncărcăm pagina ca să vadă contul conectat.
import { createInstagramHandoff } from '@/app/actions/instagram-handoff'

function isIOSApp(): boolean {
  try { return !!(window as any).Capacitor?.isNativePlatform?.() } catch { return false }
}

export async function startInstagramConnect(kind: 'influencer' | 'brand' = 'influencer') {
  const direct = kind === 'brand' ? '/api/auth/instagram?kind=brand' : '/api/auth/instagram'
  if (!isIOSApp()) { window.location.href = direct; return }
  const r: any = await createInstagramHandoff(kind).catch(() => null)
  if (!r?.token) { window.location.href = direct; return }
  const url = `${window.location.origin}/api/auth/instagram?kind=${kind}&handoff=${encodeURIComponent(r.token)}`
  const opened = window.open(url, '_blank')
  if (!opened) { window.location.href = direct; return }
  const back = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', back); window.location.reload() } }
  setTimeout(() => document.addEventListener('visibilitychange', back), 1000)
}

/** La fel pentru TikTok: direct pe site și pe Android, prin Safari cu bilet semnat în aplicația de iPhone. */
export async function startTikTokConnect() {
  const direct = '/api/auth/tiktok'
  if (!isIOSApp()) { window.location.href = direct; return }
  const r: any = await createInstagramHandoff('influencer').catch(() => null)
  if (!r?.token) { window.location.href = direct; return }
  const opened = window.open(`${window.location.origin}/api/auth/tiktok?handoff=${encodeURIComponent(r.token)}`, '_blank')
  if (!opened) { window.location.href = direct; return }
  const back = () => { if (document.visibilityState === 'visible') { document.removeEventListener('visibilitychange', back); window.location.reload() } }
  setTimeout(() => document.addEventListener('visibilitychange', back), 1000)
}
