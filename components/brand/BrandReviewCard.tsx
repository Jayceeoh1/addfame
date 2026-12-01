'use client'

// Dashboard brand: „Cum ți se pare AddFame?” — stele + comentariu + acord pentru homepage.
// O singură recenzie per cont (se poate modifica). Nu se dă nimic în schimb, ca recenziile să rămână sincere.
import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'

const LABELS = ['', 'Foarte slab', 'Slab', 'Ok', 'Bun', 'Excelent']

export default function BrandReviewCard() {
  const [ready, setReady] = useState(false)
  const [existing, setExisting] = useState(false)
  const [rating, setRating] = useState(0)
  const [hover, setHover] = useState(0)
  const [comment, setComment] = useState('')
  const [publicOk, setPublicOk] = useState(true)
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    fetch('/api/platform-review').then(r => r.json()).then(d => { if (d?.existing) setExisting(true) }).catch(() => {}).finally(() => setReady(true))
  }, [])

  async function submit() {
    if (!rating || saving) return
    setSaving(true); setErr('')
    const res = await fetch('/api/platform-review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comment, role: 'brand', publicOk }),
    }).catch(() => null)
    setSaving(false)
    if (res?.ok) setDone(true)
    else setErr('Nu am putut salva recenzia. Încearcă din nou.')
  }

  if (!ready || (existing && !done)) return null

  return (
    <section className="bd-card" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      {done ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2>Mulțumim pentru recenzie!</h2>
          <p style={{ margin: 0, fontSize: 14, color: '#4a4770' }}>Ne ajută să facem AddFame mai bun pentru branduri.{publicOk && rating >= 4 && comment.trim() ? ' După o verificare, poate apărea pe addfame.ro.' : ''}</p>
        </div>
      ) : (<>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <h2>Cum ți se pare AddFame?</h2>
          <p style={{ margin: 0, fontSize: 14, color: '#4a4770' }}>Spune-ne sincer cum a fost colaborarea cu platforma și cu creatorii.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }} role="radiogroup" aria-label="Nota ta">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} din 5`}
              onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)}
              style={{ width: 40, height: 40, border: 0, background: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 }}>
              <Star size={28} fill={(hover || rating) >= n ? '#f5b400' : 'none'} color={(hover || rating) >= n ? '#f5b400' : '#c9c6dd'} />
            </button>
          ))}
          {(hover || rating) > 0 && <span style={{ fontSize: 14, fontWeight: 700, color: '#14123a', marginLeft: 6 }}>{LABELS[hover || rating]}</span>}
        </div>
        <textarea value={comment} onChange={e => setComment(e.target.value)} maxLength={500} rows={3}
          placeholder="Ce ți-a plăcut? Ce am putea face mai bine?"
          style={{ width: '100%', boxSizing: 'border-box', border: '1.5px solid #e5e3f3', borderRadius: 12, padding: '10px 12px', font: 'inherit', fontSize: 14, resize: 'vertical' }} />
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: '#4a4770', cursor: 'pointer' }}>
          <input type="checkbox" checked={publicOk} onChange={e => setPublicOk(e.target.checked)} style={{ marginTop: 2 }} />
          <span>Recenzia poate apărea pe addfame.ro, cu numele și logo-ul firmei.</span>
        </label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button type="button" onClick={submit} disabled={!rating || saving}
            style={{ height: 44, padding: '0 20px', borderRadius: 12, border: 0, background: rating ? '#7040f0' : '#e5e3f3', color: rating ? '#fff' : '#8a87a8', fontWeight: 800, cursor: rating ? 'pointer' : 'default' }}>
            {saving ? 'Se trimite…' : 'Trimite recenzia'}
          </button>
          {err && <span style={{ fontSize: 13, fontWeight: 700, color: '#9b1c1c' }}>{err}</span>}
        </div>
      </>)}
    </section>
  )
}
