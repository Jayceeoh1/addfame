'use client'
// Ninsoare de sărbători în aplicațiile de telefon (1 decembrie – 7 ianuarie).
// Un singur <canvas> peste pagină, fără clicuri (pointer-events: none), oprit când aplicația e în fundal
// și pentru cine are „reducerea mișcării” pornită.
import { useEffect, useRef, useState } from 'react'
import { useIsNativeApp } from '@/lib/native-app'

function inSeason(now = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', month: 'numeric', day: 'numeric' }).formatToParts(now)
  const m = Number(p.find(x => x.type === 'month')?.value)
  const d = Number(p.find(x => x.type === 'day')?.value)
  return m === 12 || (m === 1 && d <= 7)
}

export default function SnowFall() {
  const native = useIsNativeApp()
  const ref = useRef<HTMLCanvasElement>(null)
  const [on, setOn] = useState(false)

  useEffect(() => {
    if (!native || !inSeason()) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    setOn(true)
  }, [native])

  useEffect(() => {
    if (!on) return
    const c = ref.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    let w = 0, h = 0, raf = 0, last = 0
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    type Flake = { x: number; y: number; r: number; vy: number; vx: number; ph: number; a: number }
    let flakes: Flake[] = []
    const make = (top: boolean): Flake => ({
      x: Math.random() * w, y: top ? -10 - Math.random() * h * 0.2 : Math.random() * h,
      r: 1 + Math.random() * 2.6, vy: 18 + Math.random() * 38, vx: -6 + Math.random() * 12,
      ph: Math.random() * Math.PI * 2, a: 0.45 + Math.random() * 0.45,
    })
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
      c.style.width = w + 'px'; c.style.height = h + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(Math.min(70, Math.max(30, w * h / 14000)))
      flakes = Array.from({ length: n }, () => make(false))
    }
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.ph += dt * 1.2
        f.y += f.vy * dt
        f.x += (f.vx + Math.sin(f.ph) * 10) * dt
        if (f.y > h + 8 || f.x < -10 || f.x > w + 10) Object.assign(f, make(true))
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        // fulgi albi cu o umbră fină albăstruie, ca să se vadă și pe fundal alb
        ctx.fillStyle = `rgba(255,255,255,${f.a})`
        ctx.shadowColor = 'rgba(90,110,200,.55)'
        ctx.shadowBlur = 3
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }
    const vis = () => {
      cancelAnimationFrame(raf); last = 0
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }
    resize()
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', vis)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis) }
  }, [on])

  if (!on) return null
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 2147483000 }} />
}
