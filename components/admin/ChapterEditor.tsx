'use client'
// Admin → Academie: editorul unui capitol (text, imagini încărcate, checklist, „Tip”, citat, buton), cu blocuri în ordine.
import { useState } from 'react'
import { ChevronUp, ChevronDown, Trash2, Upload } from 'lucide-react'
import { CHAPTER_BLOCK_LABELS, type ChapterBlock } from '@/lib/academy'

const BLANK: Record<ChapterBlock['k'], ChapterBlock> = {
  text: { k: 'text', text: '' },
  image: { k: 'image', url: '', caption: '', tone: '' },
  images: { k: 'images', items: [{ url: '', caption: '', tone: 'good' }, { url: '', caption: '', tone: 'bad' }] },
  checklist: { k: 'checklist', title: '', items: [], homework: false },
  tip: { k: 'tip', title: '', text: '' },
  quote: { k: 'quote', text: '' },
  cta: { k: 'cta', label: 'Trimite profilul pentru feedback', href: '/influencer/academie#cereri', note: '' },
}

/** Încarcă o imagine în Storage (bucket „academie”) și întoarce linkul public. */
async function uploadImage(file: File): Promise<{ url?: string; error?: string }> {
  const fd = new FormData(); fd.append('file', file)
  const r = await fetch('/api/admin/academie/upload', { method: 'POST', body: fd }).catch(() => null)
  const j = r ? await r.json().catch(() => ({})) : {}
  if (!r || !r.ok || !j.url) return { error: j.error || 'Nu am putut încărca imaginea.' }
  return { url: j.url }
}

export function ImageField({ value, onChange, simple = false }: { value: { url: string; caption?: string; tone?: string }; onChange: (v: any) => void; simple?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    setBusy(true); setErr('')
    const r = await uploadImage(file)
    setBusy(false)
    if (r.error) setErr(r.error); else onChange({ ...value, url: r.url })
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, border: '1px dashed #d9d4ee', borderRadius: 12, padding: 10, background: '#fff' }}>
      {value.url
        ? <img src={value.url} alt="" style={{ width: '100%', maxHeight: 180, objectFit: 'contain', borderRadius: 10, background: '#f6f4fb' }} />
        : <span style={{ fontSize: 12.5, color: '#5a5780' }}>Nicio imagine încă.</span>}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="aa-b" style={{ cursor: 'pointer', height: 34, fontSize: 12.5 }}>
          <Upload size={13} /> {busy ? 'Se încarcă…' : value.url ? 'Schimbă' : 'Încarcă imagine'}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} style={{ display: 'none' }} />
        </label>
        {value.url && simple && <button className="aa-b" style={{ height: 34, fontSize: 12.5 }} onClick={() => onChange({ ...value, url: '' })}>Scoate</button>}
        {!simple && <select className="aa-in" style={{ width: 'auto', height: 34, fontSize: 12.5 }} value={value.tone || ''} onChange={e => onChange({ ...value, tone: e.target.value })} aria-label="Eticheta imaginii">
          <option value="">Fără etichetă</option>
          <option value="good">„Așa da”</option>
          <option value="bad">„Așa nu”</option>
        </select>}
      </div>
      {!simple && <input className="aa-in" style={{ fontSize: 13 }} value={value.caption || ''} placeholder="Descrierea imaginii (apare sub ea și ajută cititoarele de ecran)" onChange={e => onChange({ ...value, caption: e.target.value })}  />}
      {err && <span style={{ color: '#9b1c1c', fontWeight: 700, fontSize: 12.5 }}>{err}</span>}
    </div>
  )
}

export default function ChapterEditor({ step, onChange }: { step: any; onChange: (patch: any) => void }) {
  const blocks: ChapterBlock[] = step.blocks || []
  const setBlocks = (b: ChapterBlock[]) => onChange({ blocks: b })
  const setBlock = (i: number, patch: any) => setBlocks(blocks.map((b, k) => k === i ? ({ ...b, ...patch } as ChapterBlock) : b))
  const move = (i: number, d: -1 | 1) => { const j = i + d; if (j < 0 || j >= blocks.length) return; const a = [...blocks]; [a[i], a[j]] = [a[j], a[i]]; setBlocks(a) }

  return (<>
    <input className="aa-in" value={step.label || ''} placeholder="Eticheta de sus (ex. Capitolul 2 · Profil) · opțional" onChange={e => onChange({ label: e.target.value })} />
    <input className="aa-in" style={{ fontWeight: 700 }} value={step.title} placeholder="Titlul capitolului" onChange={e => onChange({ title: e.target.value })} />
    <textarea className="aa-ta" rows={2} value={step.lead || ''} placeholder="Fraza de sub titlu (opțional)" onChange={e => onChange({ lead: e.target.value })} />

    {blocks.map((b, i) => (
      <div key={i} style={{ border: '1px solid #e6e1f5', borderRadius: 14, padding: 10, display: 'flex', flexDirection: 'column', gap: 6, background: '#faf9ff' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <b style={{ fontSize: 12, color: '#5a5780', flex: 1 }}>{CHAPTER_BLOCK_LABELS[b.k]}</b>
          <button className="aa-ib" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Blocul mai sus"><ChevronUp size={14} /></button>
          <button className="aa-ib" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} aria-label="Blocul mai jos"><ChevronDown size={14} /></button>
          <button className="aa-ib" onClick={() => setBlocks(blocks.filter((_, k) => k !== i))} aria-label="Șterge blocul" style={{ color: '#9b1c1c' }}><Trash2 size={14} /></button>
        </div>
        {b.k === 'text' && (<>
          <textarea className="aa-ta" rows={5} value={b.text} onChange={e => setBlock(i, { text: e.target.value })} />
          <span style={{ fontSize: 12, color: '#6b6890', fontWeight: 600 }}>Rând gol = paragraf nou · **text** = bold · „## ” = subtitlu · „&gt; ” = casetă · „- ” = listă</span>
        </>)}
        {b.k === 'image' && <ImageField value={b} onChange={v => setBlock(i, v)} />}
        {b.k === 'images' && (
          <div className="aa-grid">
            {b.items.map((it, j) => <ImageField key={j} value={it} onChange={v => setBlock(i, { items: b.items.map((x, n) => n === j ? v : x) })} />)}
          </div>
        )}
        {b.k === 'checklist' && (<>
          <input className="aa-in" value={b.title || ''} placeholder="Titlu (ex. Checklist rapid / Ce ai de făcut:)" onChange={e => setBlock(i, { title: e.target.value })} />
          <textarea className="aa-ta" rows={4} value={b.items.join('\n')} placeholder="Câte un punct pe rând" onChange={e => setBlock(i, { items: e.target.value.split('\n') })} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 600 }}>
            <input type="checkbox" checked={!!b.homework} onChange={e => setBlock(i, { homework: e.target.checked })} style={{ width: 18, height: 18, accentColor: '#5b2fd0' }} />
            E tema lecției (casetă evidențiată)
          </label>
        </>)}
        {b.k === 'tip' && (<>
          <input className="aa-in" value={b.title || ''} placeholder="Titlu (ex. Tip real) · opțional" onChange={e => setBlock(i, { title: e.target.value })} />
          <textarea className="aa-ta" rows={3} value={b.text} onChange={e => setBlock(i, { text: e.target.value })} />
        </>)}
        {b.k === 'quote' && <textarea className="aa-ta" rows={2} value={b.text} placeholder="Fraza scoasă în evidență" onChange={e => setBlock(i, { text: e.target.value })} />}
        {b.k === 'cta' && (<>
          <input className="aa-in" value={b.label} placeholder="Textul butonului" onChange={e => setBlock(i, { label: e.target.value })} />
          <input className="aa-in" value={b.href} placeholder="/influencer/academie#cereri sau https://…" onChange={e => setBlock(i, { href: e.target.value })} />
          <input className="aa-in" value={b.note || ''} placeholder="Text mic lângă buton (opțional)" onChange={e => setBlock(i, { note: e.target.value })} />
        </>)}
      </div>
    ))}

    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {(Object.keys(BLANK) as ChapterBlock['k'][]).map(k => (
        <button key={k} className="aa-b" style={{ height: 32, fontSize: 12.5 }} onClick={() => setBlocks([...blocks, JSON.parse(JSON.stringify(BLANK[k]))])}>+ {CHAPTER_BLOCK_LABELS[k]}</button>
      ))}
    </div>
  </>)
}
