'use client'
// Butoanele „Descarcă din App Store” și „Google Play”. Nu apar în aplicația nativă (acolo utilizatorul o are deja).
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/app-links'
import { useIsNativeApp } from '@/lib/native-app'

export default function AppStoreBadge({ size = 'md', className = '' }: { size?: 'sm' | 'md'; className?: string }) {
  const native = useIsNativeApp()
  if (native) return null
  const sm = size === 'sm'
  return (
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Descarcă AddFame din App Store"
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: sm ? 8 : 10,
        background: '#000', color: '#fff', textDecoration: 'none',
        borderRadius: sm ? 9 : 11, padding: sm ? '7px 14px 7px 11px' : '9px 18px 9px 14px',
        border: '1px solid #a6a6a6', lineHeight: 1.1, width: 'fit-content',
      }}
    >
      <svg width={sm ? 18 : 22} height={sm ? 18 : 22} viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
        <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
      </svg>
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: sm ? 9 : 10, fontWeight: 500, letterSpacing: '.02em' }}>Descarcă din</span>
        <span style={{ fontSize: sm ? 15 : 18, fontWeight: 600, letterSpacing: '-.01em' }}>App Store</span>
      </span>
    </a>
  )
}

/** Butonul „Descarcă din Google Play” (aplicația Android). Nu apare în aplicația nativă. */
export function GooglePlayBadge({ size = 'md', className = '' }: { size?: 'sm' | 'md'; className?: string }) {
  const native = useIsNativeApp()
  if (native) return null
  const sm = size === 'sm'
  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Descarcă AddFame din Google Play"
      className={className}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: sm ? 8 : 10,
        background: '#000', color: '#fff', textDecoration: 'none',
        borderRadius: sm ? 9 : 11, padding: sm ? '7px 14px 7px 11px' : '9px 18px 9px 14px',
        border: '1px solid #a6a6a6', lineHeight: 1.1, width: 'fit-content',
      }}
    >
      <svg width={sm ? 18 : 22} height={sm ? 18 : 22} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.6 1.8 13.5 12 3.6 22.2c-.4-.2-.6-.6-.6-1.1V2.9c0-.5.2-.9.6-1.1z" fill="#2fc0ff" />
        <path d="M16.9 8.6 13.5 12 3.6 1.8c.3-.2.8-.2 1.2 0l12.1 6.8z" fill="#34d36b" />
        <path d="M16.9 15.4 4.8 22.2c-.4.2-.9.2-1.2 0L13.5 12l3.4 3.4z" fill="#ff4b55" />
        <path d="m20.4 10.6-3.5-2-3.4 3.4 3.4 3.4 3.5-2c1.1-.6 1.1-2.2 0-2.8z" fill="#ffc83d" />
      </svg>
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: sm ? 9 : 10, fontWeight: 500, letterSpacing: '.02em' }}>Descarcă din</span>
        <span style={{ fontSize: sm ? 15 : 18, fontWeight: 600, letterSpacing: '-.01em' }}>Google Play</span>
      </span>
    </a>
  )
}

/** Ambele magazine, unul lângă altul (se așază unul sub altul pe ecrane înguste). */
export function StoreBadges({ size = 'md', className = '' }: { size?: 'sm' | 'md'; className?: string }) {
  const native = useIsNativeApp()
  if (native) return null
  return (
    <span className={className} style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      <AppStoreBadge size={size} />
      <GooglePlayBadge size={size} />
    </span>
  )
}
