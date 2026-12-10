'use client'
// Detectează aplicația nativă AddFame (iPhone prin Capacitor, Android prin TWA din Google Play).
// În aplicație ascundem vânzările de conținut digital (Academy Member),
// pentru că Apple și Google cer ca acestea să treacă prin plata din magazin.
import { useEffect, useState } from 'react'

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const cap = (window as any).Capacitor
    if (cap?.isNativePlatform?.()) return true
  } catch {}
  if (/\bAddFameApp\b/.test(navigator.userAgent || '')) return true
  // Aplicația Android (TWA din Google Play) rulează în Chrome, deci nu putem schimba user agent-ul.
  // La deschidere, Chrome trimite referrer-ul android-app://ro.addfame.twa; îl ținem minte pe sesiune.
  try {
    if ((document.referrer || '').startsWith('android-app://ro.addfame.twa')) {
      sessionStorage.setItem('af_twa', '1')
    }
    if (sessionStorage.getItem('af_twa') === '1') return true
  } catch {}
  return false
}

/** false la randarea pe server și la primul render, apoi valoarea reală (fără erori de hidratare). */
export function useIsNativeApp(): boolean {
  const [native, setNative] = useState(false)
  useEffect(() => { setNative(isNativeApp()) }, [])
  return native
}
