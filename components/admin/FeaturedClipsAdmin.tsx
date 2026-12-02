'use client'

// Admin → Setări: postările alese pentru „Postări recente pe AddFame” din dashboardul de branduri.
// Apar primele, în ordinea de aici; după ele se rotesc ultimele postări din colaborări.
import { useEffect, useState } from 'react'
import { getPlatformSettings, updatePlatformSettings } from '@/app/actions/admin'
import { FEATURED_KEY, MAX_FEATURED, parseFeaturedInput } from '@/lib/featured-clips'

export default function FeaturedClipsAdmin() {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)

  useEffect(() => {
    getPlatformSettings(FEATURED_KEY).then((r: any) => {
      const urls = r?.data?.urls || r?.value?.urls || r?.data?.value?.urls
      if (Array.isArray(urls)) setText(urls.join('\n'))
    }).catch(() => {})
  }, [])

  async function save() {
    const { urls, invalid } = parseFeaturedInput(text)
    if (invalid.length) { setMsg({ ok: false, t: `Linkuri nerecunoscute: ${invalid.slice(0, 3).join(', ')}` }); return }
    setBusy(true); setMsg(null)
    const r: any = await updatePlatformSettings(FEATURED_KEY, { urls })
    setBusy(false)
    if (r?.error) setMsg({ ok: false, t: r.error })
    else { setText(urls.join('\n')); setMsg({ ok: true, t: urls.length ? `Salvat: ${urls.length} ${urls.length === 1 ? 'postare' : 'postări'}.` : 'Salvat: lista e goală, se arată doar ultimele postări.' }) }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 mb-6 shadow-sm">
      <p className="text-sm font-black text-gray-900 mb-1">Postări alese pentru dashboardul de branduri</p>
      <p className="text-xs text-gray-500 mb-3">Câte un link de Instagram sau TikTok pe rând (maxim {MAX_FEATURED}). Apar primele la „Postări recente pe AddFame”, în ordinea de aici; după ele se rotesc ultimele postări din colaborări. Poza se vede doar pentru postările din campanii AddFame.</p>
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
    </div>
  )
}
