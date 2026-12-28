'use client'
// Admin → Optimizare poze: micșorează avatarele mari (o singură dată) ca să scadă traficul Supabase (cached egress).
// Totul se face în browserul adminului: descarcă poza, o redimensionează la 600 px (JPG) și o pune înapoi pe aceeași cale.
import { useRef, useState } from 'react'

const MIN_BYTES = 250 * 1024 // atingem doar pozele mai mari de 250 KB
const MAX_SIDE = 600

function shrink(blob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
        const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale))
        const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale))
        const c = document.createElement('canvas'); c.width = w; c.height = h
        const ctx = c.getContext('2d'); if (!ctx) throw new Error('canvas')
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h)
        c.toBlob(b => { URL.revokeObjectURL(url); b ? resolve(b) : reject(new Error('blob')) }, 'image/jpeg', 0.82)
      } catch (e) { URL.revokeObjectURL(url); reject(e) }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')) }
    img.src = url
  })
}

export default function OptimizarePoze() {
  const [st, setSt] = useState({ total: 0, done: 0, changed: 0, skipped: 0, failed: 0, before: 0, after: 0 })
  const [running, setRunning] = useState(false)
  const [msg, setMsg] = useState('')
  const stop = useRef(false)

  async function run() {
    setRunning(true); stop.current = false; setMsg('Încarc lista…')
    const r = await fetch('/api/admin/avatars/recompress', { cache: 'no-store' }).then(x => x.json()).catch(() => null)
    if (!r?.items) { setMsg(r?.error || 'Nu am putut încărca lista.'); setRunning(false); return }
    const items: { path: string; url: string }[] = r.items
    const s = { total: items.length, done: 0, changed: 0, skipped: 0, failed: 0, before: 0, after: 0 }
    setSt({ ...s }); setMsg('')
    let i = 0
    async function worker() {
      while (i < items.length && !stop.current) {
        const it = items[i++]
        try {
          const blob = await fetch(`${it.url}?v=${Date.now()}`, { cache: 'no-store' }).then(x => { if (!x.ok) throw new Error(String(x.status)); return x.blob() })
          if (blob.size < MIN_BYTES) { s.skipped++ } else {
            const out = await shrink(blob)
            if (out.size >= blob.size * 0.8) { s.skipped++ } else {
              const fd = new FormData(); fd.append('path', it.path); fd.append('file', new File([out], 'avatar.jpg', { type: 'image/jpeg' }))
              const up = await fetch('/api/admin/avatars/recompress', { method: 'POST', body: fd }).then(x => x.json())
              if (!up?.ok) throw new Error(up?.error || 'upload')
              s.changed++; s.before += blob.size; s.after += out.size
            }
          }
        } catch { s.failed++ }
        s.done++; setSt({ ...s })
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setMsg(stop.current ? 'Oprit. Poți porni din nou oricând: pozele deja micșorate sunt sărite.' : 'Gata!')
    setRunning(false)
  }

  const mb = (b: number) => (b / 1024 / 1024).toFixed(1)
  return (
    <div style={{ maxWidth: 640, margin: '24px auto', padding: '0 16px', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px' }}>Optimizare poze de profil</h1>
      <p style={{ color: '#555', fontSize: 14, lineHeight: 1.5 }}>
        Micșorează avatarele creatorilor mai mari de 250 KB la {MAX_SIDE} px (JPG). Linkurile rămân aceleași, deci profilurile nu se schimbă.
        Ține pagina deschisă până se termină. Dacă o închizi, poți porni din nou: pozele deja micșorate sunt sărite.
      </p>
      <div style={{ display: 'flex', gap: 8, margin: '14px 0' }}>
        <button disabled={running} onClick={run} style={{ padding: '10px 16px', borderRadius: 10, border: 0, background: '#5b2fd0', color: '#fff', fontWeight: 800, cursor: 'pointer', opacity: running ? 0.6 : 1 }}>
          {running ? 'Se micșorează…' : 'Pornește optimizarea'}
        </button>
        {running && <button onClick={() => { stop.current = true }} style={{ padding: '10px 16px', borderRadius: 10, border: '1px solid #ddd', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Oprește</button>}
      </div>
      {st.total > 0 && (
        <div style={{ background: '#f6f5fb', borderRadius: 12, padding: 14, fontSize: 14, lineHeight: 1.8 }}>
          <div><b>{st.done}</b> / {st.total} verificate</div>
          <div>Micșorate: <b>{st.changed}</b> · deja mici: {st.skipped} · erori: {st.failed}</div>
          <div>Mărime înainte: <b>{mb(st.before)} MB</b> → după: <b>{mb(st.after)} MB</b></div>
        </div>
      )}
      {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}
    </div>
  )
}
