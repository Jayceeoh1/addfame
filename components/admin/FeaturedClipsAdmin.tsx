'use client'

// Admin → Setări: postările alese pentru „Postări recente pe AddFame” din dashboardul de branduri.
// Când lista nu e goală, brandurile văd doar aceste postări, fixe (fără rotație).
// Postările din campanii AddFame își iau singure poza; pentru celelalte încarci tu un screenshot.
import { useEffect, useState } from 'react'
import { getPlatformSettings, updatePlatformSettings } from '@/app/actions/admin'
import { FEATURED_KEY, MAX_FEATURED, parseFeaturedInput, postCode } from '@/lib/featured-clips'

type Preview = { url: string; thumb: string | null }

export default function FeaturedClipsAdmin() {
  const [text, setText] = useState('')
  const [saved, setSaved] = useState<{ urls: string[]; thumbs: Record<string, string> }>({ urls: [], thumbs: {} })
  const [previews, setPreviews] = useState<Preview[]>([])
  const [busy, setBusy] = useState(false)
  const [upBusy, setUpBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)

  const loadPreviews = () => fetch('/api/public/featured-clips', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(j => setPreviews((j?.clips || []).map((c: any) => ({ url: c.url, thumb: c.thumbnail_url || null }))))
    .catch(() => {})

  useEffect(() => {
    getPlatformSettings(FEATURED_KEY).then((r: any) => {
      const v = r?.data?.value || {}
      const urls = Array.isArray(v.urls) ? v.urls : []
      setSaved({ urls, thumbs: v.thumbs && typeof v.thumbs === 'object' ? v.thumbs : {} })
      setText(urls.join('\n'))
    }).catch(() => {})
    loadPreviews()
  }, [])

  async function save() {
    const { urls, invalid } = parseFeaturedInput(text)
    if (invalid.length) { setMsg({ ok: false, t: `Linkuri nerecunoscute: ${invalid.slice(0, 3).join(', ')}` }); return }
    setBusy(true); setMsg(null)
    // păstrăm doar pozele postărilor care au rămas în listă
    const codes = new Set(urls.map(u => postCode(u)))
    const thumbs = Object.fromEntries(Object.entries(saved.thumbs).filter(([k]) => codes.has(k)))
    const r: any = await updatePlatformSettings(FEATURED_KEY, { urls, thumbs })
    setBusy(false)
    if (r?.error) { setMsg({ ok: false, t: r.error }); return }
    setSaved({ urls, thumbs }); setText(urls.join('\n'))
    setMsg({ ok: true, t: urls.length ? `Salvat: ${urls.length} ${urls.length === 1 ? 'postare' : 'postări'}.` : 'Salvat: lista e goală, se arată doar ultimele postări.' })
    loadPreviews()
  }

  async function upload(url: string, file: File | null | undefined) {
    if (!file) return
    const code = postCode(url)
    if (!code) return
    setUpBusy(code); setMsg(null)
    const fd = new FormData(); fd.append('file', file); fd.append('url', url)
    const r = await fetch('/api/admin/featured-clip-thumb', { method: 'POST', body: fd }).then(x => x.json()).catch(() => null)
    setUpBusy(null)
    if (!r?.ok) { setMsg({ ok: false, t: r?.error || 'Nu am putut încărca poza.' }); return }
    setSaved(s => ({ ...s, thumbs: { ...s.thumbs, [code]: r.url } }))
    setMsg({ ok: true, t: 'Poza a fost salvată.' })
    loadPreviews()
  }

  const prevOf = (u: string) => previews.find(p => postCode(p.url) === postCode(u))

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-6 shadow-sm">
      <p className="text-sm font-black text-gray-900 mb-1">Postări alese pentru dashboardul de branduri</p>
      <p className="text-xs text-gray-500 mb-3">Câte un link de Instagram sau TikTok pe rând (maxim {MAX_FEATURED}). La „Postări recente pe AddFame” se arată doar acestea, fixe, în ordinea de aici (primele 5; pe telefon primele 3). Dacă golești lista, revin ultimele postări din colaborări, care se schimbă singure. Postările din campanii AddFame își iau singure poza; pentru celelalte încarcă mai jos un screenshot.</p>
      <textarea value={text} onChange={e => { setText(e.target.value); setMsg(null) }} rows={6}
        placeholder={'https://www.instagram.com/reel/…\nhttps://www.instagram.com/p/…'}
        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm text-gray-900 outline-none focus:border-indigo-400 font-mono" />
      <div className="flex items-center gap-3 mt-3 flex-wrap">
        <button onClick={save} disabled={busy}
          className="px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60">
          {busy ? 'Se salvează…' : 'Salvează postările'}
        </button>
        {msg && <span className={`text-xs font-bold ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.t}</span>}
      </div>

      {saved.urls.length > 0 && (
        <div className="mt-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {saved.urls.map((u, i) => {
            const code = postCode(u) || u
            const thumb = saved.thumbs[code] || prevOf(u)?.thumb || null
            return (
              <div key={code} className="rounded-xl border border-gray-200 overflow-hidden" style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ aspectRatio: '9 / 12', background: 'linear-gradient(160deg,#3a2f8f,#14123a)', position: 'relative' }}>
                  {thumb && <img src={thumb} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
                  <span style={{ position: 'absolute', top: 6, left: 6, fontSize: 11, fontWeight: 800, padding: '2px 7px', borderRadius: 6, background: 'rgba(0,0,0,.55)', color: '#fff' }}>#{i + 1}</span>
                  {!thumb && <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#d9d0ff', fontSize: 12, fontWeight: 800 }}>Fără poză</span>}
                </div>
                <div className="p-2" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <a href={u} target="_blank" rel="noopener noreferrer" className="text-[11px] font-bold text-indigo-600 truncate">{code}</a>
                  <label className={`text-[11px] font-black text-center rounded-lg px-2 py-1.5 cursor-pointer ${thumb ? 'bg-gray-100 text-gray-700' : 'bg-indigo-600 text-white'}`}>
                    {upBusy === code ? 'Se încarcă…' : thumb ? 'Schimbă poza' : 'Încarcă poza'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={!!upBusy}
                      onChange={e => { upload(u, e.target.files?.[0]); e.currentTarget.value = '' }} />
                  </label>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
