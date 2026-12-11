'use client'
// Admin → Puncte: pornește/oprește „Scutură bradul”, datele evenimentului și cine a scuturat în fiecare zi.
import { useEffect, useState } from 'react'
import { adminGetTree, adminSetTree } from '@/app/actions/shake-tree'
import { dayLabel } from '@/lib/shake-tree'

export default function ShakeTreeAdmin() {
  const [d, setD] = useState<any>(null)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const load = () => adminGetTree().then((r: any) => { if (r?.error) setErr(r.error); else { setD(r); setStart(r.start); setEnd(r.end) } }).catch(() => {})
  useEffect(() => { load() }, [])

  async function save(enabled: boolean) {
    setBusy(true); setErr(null)
    const r: any = await adminSetTree({ enabled, start, end })
    setBusy(false)
    if (r?.error) setErr(r.error); else load()
  }

  return (
    <div className="rounded-2xl border-2 border-green-200 bg-gradient-to-br from-green-50 via-white to-red-50 p-4 mb-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex-1 min-w-[220px]">
          <p className="text-xs font-black text-green-800 uppercase tracking-wider mb-1">🎄 Scutură bradul</p>
          <p className="text-sm font-black text-gray-900 mb-1">O scuturare pe zi · cadou 5–35 puncte · +25 pentru 7 din 7</p>
          <p className="text-xs text-gray-500">Doar profilurile aprobate. Influencerii îl văd în dashboard și la /influencer/scutura-bradul (înainte de start apare ca anunț).</p>
        </div>
        {d && (
          <div className="flex items-center gap-2 flex-wrap">
            <input type="date" value={start} onChange={e => setStart(e.target.value)} className="border rounded-lg px-2 py-1.5 text-xs" aria-label="Prima zi" />
            <input type="date" value={end} onChange={e => setEnd(e.target.value)} className="border rounded-lg px-2 py-1.5 text-xs" aria-label="Ultima zi" />
            <button onClick={() => save(d.enabled)} disabled={busy} className="px-3 py-2 rounded-lg text-xs font-black bg-white border-2 border-gray-200">Salvează datele</button>
            <button onClick={() => save(!d.enabled)} disabled={busy}
              className={`px-4 py-2 rounded-lg text-xs font-black ${d.enabled ? 'bg-white border-2 border-red-200 text-red-600' : 'bg-green-700 text-white'}`}>
              {busy ? '…' : d.enabled ? 'Oprește' : 'Pornește'}
            </button>
          </div>
        )}
      </div>
      {d && (
        <div className="mt-3 flex flex-col gap-2 text-xs">
          <div className="flex flex-wrap gap-2">
            <span className={`px-2.5 py-1 rounded-full font-black border ${d.enabled ? 'bg-green-50 text-green-700 border-green-200' : 'bg-gray-50 text-gray-600 border-gray-200'}`}>{d.enabled ? 'Pornit' : 'Oprit'}</span>
            {d.ready ? (<>
              <span className="px-2.5 py-1 rounded-full font-black bg-white border text-gray-800">{d.players} creatori</span>
              <span className="px-2.5 py-1 rounded-full font-black bg-white border text-gray-800">{d.shakes} scuturări</span>
              <span className="px-2.5 py-1 rounded-full font-black bg-white border text-gray-800">{d.points} puncte acordate</span>
              <span className="px-2.5 py-1 rounded-full font-black bg-white border text-gray-800">{d.streaks} cu 7 din 7</span>
            </>) : <span className="px-2.5 py-1 rounded-full font-black bg-red-50 text-red-700 border border-red-200">Rulează SQL 86 în Supabase</span>}
          </div>
          {d.ready && (
            <div className="flex flex-wrap gap-2">
              {d.perDay.map((x: any) => <span key={x.day} className="px-2.5 py-1 rounded-full font-bold bg-white border border-green-100 text-gray-700">{dayLabel(x.day)}: {x.count} · {x.points} p</span>)}
            </div>
          )}
        </div>
      )}
      {err && <p className="mt-2 text-xs font-bold text-red-600">{err}</p>}
    </div>
  )
}
