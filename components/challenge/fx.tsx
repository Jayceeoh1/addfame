'use client'
// Efecte comune pentru concursuri: imagine cu emoji de rezervă, explozie de confetti și mesajul „+15 puncte”.
import { useEffect, useState } from 'react'

/** Imaginea temei; dacă fișierul lipsește încă, arată emoji-ul. */
export function ThemeImg({ src, emoji, size, alt = '', style }: { src: string | null; emoji: string; size: number; alt?: string; style?: React.CSSProperties }) {
  const [bad, setBad] = useState(!src)
  if (bad) return <span aria-hidden={!alt} role={alt ? 'img' : undefined} aria-label={alt || undefined} style={{ fontSize: size * 0.8, lineHeight: 1, display: 'inline-grid', placeItems: 'center', width: size, height: size, ...style }}>{emoji}</span>
  return <img src={src!} alt={alt} width={size} height={size} onError={() => setBad(true)} draggable={false} style={{ width: size, height: size, objectFit: 'contain', userSelect: 'none', ...style }} />
}

/** Confetti care explodează dintr-un punct (coordonate de ecran). */
export function Burst({ x, y, colors, onDone, count = 34 }: { x: number; y: number; colors: string[]; onDone?: () => void; count?: number }) {
  const [parts] = useState(() => Array.from({ length: count }, (_, i) => {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4
    const d = 70 + Math.random() * 110
    return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 40, r: Math.random() * 540 - 270, c: colors[i % colors.length], w: 6 + Math.random() * 6, round: Math.random() < 0.35 }
  }))
  useEffect(() => { const t = setTimeout(() => onDone?.(), 1100); return () => clearTimeout(t) }, [onDone])
  return (
    <div aria-hidden style={{ position: 'fixed', left: x, top: y, width: 0, height: 0, zIndex: 9999, pointerEvents: 'none' }}>
      <style>{`@keyframes cfx-fly { from { transform: translate(0,0) rotate(0); opacity: 1 } to { transform: translate(var(--dx), var(--dy)) rotate(var(--r)); opacity: 0 } }`}</style>
      {parts.map((p, i) => (
        <i key={i} style={{
          position: 'absolute', left: 0, top: 0, width: p.w, height: p.round ? p.w : p.w * 0.45, borderRadius: p.round ? '50%' : 2, background: p.c,
          ['--dx' as any]: `${p.dx}px`, ['--dy' as any]: `${p.dy + 60}px`, ['--r' as any]: `${p.r}deg`,
          animation: 'cfx-fly 1s cubic-bezier(.15,.7,.3,1) forwards',
        }} />
      ))}
    </div>
  )
}

/** Mesaj scurt care urcă și dispare („+15 puncte”). */
export function PointsPop({ x, y, text, onDone }: { x: number; y: number; text: string; onDone?: () => void }) {
  useEffect(() => { const t = setTimeout(() => onDone?.(), 1600); return () => clearTimeout(t) }, [onDone])
  return (
    <div role="status" style={{ position: 'fixed', left: x, top: y, transform: 'translate(-50%,-50%)', zIndex: 10000, pointerEvents: 'none', fontWeight: 900, fontSize: 22, color: '#fff', background: 'linear-gradient(135deg,#5a35e6,#9030f0)', padding: '8px 16px', borderRadius: 999, boxShadow: '0 10px 30px rgba(90,53,230,.45)', whiteSpace: 'nowrap', animation: 'cfx-pop 1.6s ease forwards' }}>
      <style>{`@keyframes cfx-pop { 0% { opacity: 0; transform: translate(-50%,-30%) scale(.6) } 15% { opacity: 1; transform: translate(-50%,-50%) scale(1.08) } 70% { opacity: 1; transform: translate(-50%,-90%) scale(1) } 100% { opacity: 0; transform: translate(-50%,-130%) scale(.95) } }`}</style>
      {text}
    </div>
  )
}
