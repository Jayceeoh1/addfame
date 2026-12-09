'use client'
// Detectează aplicația nativă AddFame (iPhone / Android, prin Capacitor).
// În aplicație ascundem vânzările de conținut digital (Academy Member),
// pentru că Apple cere ca acestea să treacă prin In-App Purchase.
import { useEffect, useState } from 'react'

export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const cap = (window as any).Capacitor
    if (cap?.isNativePlatform?.()) return true
  } catch {}
  return /\bAddFameApp\b/.test(navigator.userAgent || '')
}

/** false la randarea pe server și la primul render, apoi valoarea reală (fără erori de hidratare). */
export function useIsNativeApp(): boolean {
  const [native, setNative] = useState(false)
  useEffect(() => { setNative(isNativeApp()) }, [])
  return native
}
