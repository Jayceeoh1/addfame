'use client'
// Admin → Academie → ✦ Asistent AI: cine a folosit asistentul virtual, câte analize a consumat și ce feedback a primit.
import { Fragment, useEffect, useMemo, useState } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { adminAssistantUsage, type AdminAssistantRow } from '@/app/actions/academy-assistant-admin'
import { GOALS, PLATFORMS } from '@/lib/academy-assistant'

const fmt = (d: string) => new Date(d).toLocaleString('ro-RO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const tone = (n: number | null) => (n == null ? { bg: '#f1f0f8', fg: '#4a4770' } : n >= 8 ? { bg: '#dcf5ec', fg: '#14532d' } : n >= 5 ? { bg: '#fff1c2', fg: '#7a5200' } : { bg: '#fdecea', fg: '#9b1c1c' })
const STARE: Record<string, { l: string; bg: string; fg: string }> = {
  bine: { l: 'Bine', bg: '#dcf5ec', fg: '#14532d' }, atentie: { l: 'De lucrat', bg: '#fff1c2', fg: '#7a5200' }, problema: { l: 'Problemă', bg: '#fdecea', fg: '#9b1c1c' },
}

function Score({ n }: { n: number | null }) {
  const t = tone(n)
  return <span style={{ display: 'inline-flex', minWidth: 38, justifyContent: 'center', fontWeight: 800, fontSize: 13, padding: '4px 8px', borderRadius: 10, background: t.bg, color: t.fg }}>{n ?? '–'}/10</span>
}

export default function AcademyAssistant() {
  const [rows, setRows] = useState<AdminAssistantRow[]>([])
  const [monthStart, setMonthStart] = useState('')
  const [limit, setLimit] = useState(15)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [who, setWho] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  async function load() {
    setLoading(true); setErr('')
    const r = await adminAssistantUsage().catch(() => ({ error: 'Nu am putut încărca datele.' }))
    if ('error' in r) setErr(r.error)
    else { setRows(r.rows); setMonthStart(r.monthStart); setLimit(r.limit) }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const people = useMemo(() => {
    const m = new Map<string, { id: string; name: string; avatar: string | null; handle: string | null; total: number; month: number; last: string; sum: number; scored: number }>()
    for (const r of rows) {
      const p = m.get(r.influencer.id) || { ...r.influencer, total: 0, month: 0, last: r.created_at, sum: 0, scored: 0 }
      p.total++
      if (monthStart && r.created_at >= monthStart) p.month++
      if (r.created_at > p.last) p.last = r.created_at
      if (r.score != null) { p.sum += r.score; p.scored++ }
      m.set(r.influencer.id, p)
    }
    return [...m.values()].sort((a, b) => b.last.localeCompare(a.last))
  }, [rows, monthStart])

  const monthRows = rows.filter(r => monthStart && r.created_at >= monthStart)
  const avg = rows.filter(r => r.score != null)
  const avgScore = avg.length ? (avg.reduce((s, r) => s + (r.score || 0), 0) / avg.length) : 0
  const needle = q.trim().toLowerCase()
  const shown = rows.filter(r => (!who || r.influencer.id === who) && (!needle || r.influencer.name.toLowerCase().includes(needle) || (r.influencer.handle || '').toLowerCase().includes(needle)))

  const card = { background: '#fff', border: '1px solid #ece9f5', borderRadius: 16, padding: '12px 16px' } as const
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={card}><b style={{ fontSize: 20 }}>{monthRows.length}</b> <span style={{ fontSize: 12, color: '#5a5780' }}>analize luna asta</span></div>
        <div style={card}><b style={{ fontSize: 20 }}>{new Set(monthRows.map(r => r.influencer.id)).size}</b> <span style={{ fontSize: 12, color: '#5a5780' }}>creatori luna asta</span></div>
        <div style={card}><b style={{ fontSize: 20 }}>{rows.length}</b> <span style={{ fontSize: 12, color: '#5a5780' }}>analize în total · {people.length} creatori</span></div>
        <div style={card}><b style={{ fontSize: 20 }}>{avg.length ? avgScore.toLocaleString('ro-RO', { maximumFractionDigits: 1 }) : '–'}</b> <span style={{ fontSize: 12, color: '#5a5780' }}>nota medie</span></div>
        <button className="aa-b" onClick={load}><RefreshCw size={14} /> Reîncarcă</button>
      </div>

      {err && <div className="bg-red-50 text-red-700 rounded-xl p-3 text-sm font-semibold">{err}</div>}
      {loading && <p style={{ color: '#6b6890', fontSize: 14 }}>Se încarcă…</p>}
      {!loading && !err && rows.length === 0 && <div style={card}><p style={{ margin: 0, fontSize: 14 }}>Niciun creator nu a folosit încă asistentul virtual.</p></div>}

      {people.length > 0 && (
        <div style={{ ...card, padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, minWidth: 560 }}>
            <thead><tr style={{ textAlign: 'left', color: '#6b6890', fontSize: 12 }}>
              <th style={{ padding: '10px 14px' }}>Creator</th><th>Luna asta</th><th>Total</th><th>Nota medie</th><th>Ultima analiză</th><th />
            </tr></thead>
            <tbody>
              {people.map(p => (
                <tr key={p.id} style={{ borderTop: '1px solid #f1eff8', background: who === p.id ? '#f7f4ff' : undefined }}>
                  <td style={{ padding: '10px 14px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {p.avatar ? <img src={p.avatar} alt="" style={{ width: 32, height: 32, borderRadius: 10, objectFit: 'cover' }} /> : <span style={{ width: 32, height: 32, borderRadius: 10, background: '#efeaff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#5b2fd0' }}>{p.name[0]?.toUpperCase()}</span>}
                      <span><b>{p.name}</b>{p.handle && <span style={{ display: 'block', fontSize: 12, color: '#6b6890' }}>@{p.handle.replace(/^@/, '')}</span>}</span>
                    </span>
                  </td>
                  <td><b>{p.month}</b><span style={{ color: '#8a86ab' }}> / {limit}</span></td>
                  <td>{p.total}</td>
                  <td><Score n={p.scored ? Math.round(p.sum / p.scored * 10) / 10 : null} /></td>
                  <td style={{ color: '#4a4870' }}>{fmt(p.last)}</td>
                  <td style={{ paddingRight: 14 }}><button className="aa-b" onClick={() => setWho(who === p.id ? null : p.id)}>{who === p.id ? 'Toți' : 'Clipurile lui'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rows.length > 0 && (
        <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <b style={{ flex: 1 }}>Clipurile trimise {who ? `· ${people.find(p => p.id === who)?.name || ''}` : ''}</b>
            <span style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: '#8a86ab' }} />
              <input className="aa-in" style={{ paddingLeft: 30, width: 220 }} placeholder="Caută creator…" value={q} onChange={e => setQ(e.target.value)} />
            </span>
          </div>
          {shown.map(r => (
            <Fragment key={r.id}>
              <button onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}
                style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', background: open === r.id ? '#faf8ff' : '#fff', border: '1px solid #ece9f5', borderRadius: 14, padding: 8, cursor: 'pointer', font: 'inherit', color: '#14123a' }}>
                {r.thumb ? <img src={r.thumb} alt="" style={{ width: 42, height: 60, objectFit: 'cover', borderRadius: 8, flex: 'none' }} /> : <span style={{ width: 42, height: 60, borderRadius: 8, background: '#f1f0f8', flex: 'none' }} />}
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <b style={{ fontSize: 14 }}>{r.influencer.name} <span style={{ fontWeight: 600, color: '#6b6890' }}>· {fmt(r.created_at)}</span></b>
                  <span style={{ fontSize: 12.5, color: '#4a4870' }}>{GOALS[r.goal || ''] || r.goal} · {PLATFORMS[r.platform || ''] || r.platform}</span>
                  <span style={{ fontSize: 13, color: '#14123a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.result?.verdict}</span>
                </span>
                <Score n={r.score} />
              </button>
              {open === r.id && r.result && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 6px 10px', fontSize: 14, lineHeight: 1.45 }}>
                  {r.result.lauda && <p style={{ margin: 0 }}><b>Cel mai bine:</b> {r.result.lauda}</p>}
                  {r.result.hook && <p style={{ margin: 0 }}><b>Hook ({r.result.hook.nota}/10):</b> {r.result.hook.ce_merge} <i style={{ fontStyle: 'normal', color: '#7a5200' }}>De îmbunătățit: {r.result.hook.de_imbunatatit}</i></p>}
                  {Array.isArray(r.result.top3) && <div><b>Top 3 de schimbat:</b><ol style={{ margin: '4px 0 0', paddingLeft: 20 }}>{r.result.top3.map((t: string, k: number) => <li key={k}>{t}</li>)}</ol></div>}
                  {Array.isArray(r.result.sectiuni) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 8 }}>
                      {r.result.sectiuni.map((s: any, k: number) => (
                        <div key={k} style={{ border: '1px solid #ece9f5', borderRadius: 12, padding: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}><b style={{ fontSize: 13 }}>{s.titlu}</b><span style={{ fontSize: 11, fontWeight: 800, padding: '2px 7px', borderRadius: 99, background: STARE[s.stare]?.bg, color: STARE[s.stare]?.fg }}>{STARE[s.stare]?.l}</span></div>
                          <p style={{ margin: '4px 0 0', fontSize: 13 }}>{s.comentariu}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {Array.isArray(r.result.hook_alternative) && r.result.hook_alternative.length > 0 && <p style={{ margin: 0 }}><b>Hook-uri propuse:</b> {r.result.hook_alternative.map((h: string) => `„${h}”`).join(' · ')}</p>}
                  {r.script && <p style={{ margin: 0, color: '#4a4870' }}><b>Textul trimis de creator:</b> {r.script}</p>}
                </div>
              )}
            </Fragment>
          ))}
          {shown.length === 0 && <p style={{ margin: 0, fontSize: 14, color: '#6b6890' }}>Nimic găsit.</p>}
        </div>
      )}
    </div>
  )
}
