'use client'
// Admin → Votare: setările votării, nominalizații, voturile live, rețelele suspecte și anunțurile.
import { useCallback, useEffect, useState } from 'react'
import {
  adminGetAwards, adminSaveAward, adminSearchCreators, adminAddNominee, adminRemoveNominee,
  adminAwardStats, adminVoidVotesByIp, adminAnnounceAward, adminListVotes, adminVoidVote,
} from '@/app/actions/awards'

const toLocalInput = (iso: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function AdminVotare() {
  const [awards, setAwards] = useState<any[]>([])
  const [form, setForm] = useState<any>(null)
  const [stats, setStats] = useState<any>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<any[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [votes, setVotes] = useState<any>({ votes: [], total: 0, pageSize: 50 })
  const [vf, setVf] = useState<{ nomineeId: string; status: string; q: string; page: number }>({ nomineeId: '', status: 'confirmed', q: '', page: 0 })
  const say = (ok: boolean, text: string) => { setMsg({ ok, text }); setTimeout(() => setMsg(null), 5000) }

  const load = useCallback(async () => {
    const r: any = await adminGetAwards()
    if (r?.error) { say(false, r.error); return }
    setAwards(r.awards)
    const a = r.awards[0]
    if (a) {
      setForm({ ...a, ends_at: toLocalInput(a.ends_at), intro: a.intro || '', rules_url: a.rules_url || '', prizes: (a.prizes || []).length ? a.prizes : [1, 2, 3].map((p, i) => ({ place: p, label: ['Gold', 'Silver', 'Bronze'][i], prize: '' })) })
      const s: any = await adminAwardStats(a.id)
      if (!s?.error) setStats(s)
    }
  }, [])
  useEffect(() => { load() }, [load])
  const loadVotes = useCallback(async () => {
    if (!form?.id) return
    const r: any = await adminListVotes(form.id, { nomineeId: vf.nomineeId || undefined, status: vf.status as any, q: vf.q, page: vf.page })
    if (!r?.error) setVotes(r)
  }, [form?.id, vf])
  useEffect(() => { const t = setTimeout(loadVotes, 250); return () => clearTimeout(t) }, [loadVotes])
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return }
    const t = setTimeout(async () => { const r: any = await adminSearchCreators(q); if (!r?.error) setFound(r.creators) }, 300)
    return () => clearTimeout(t)
  }, [q])

  async function run(fn: () => Promise<any>, okText: string) {
    setBusy(true)
    const r: any = await fn()
    setBusy(false)
    if (r?.error) say(false, r.error); else { say(true, okText); await load(); await loadVotes() }
  }

  if (!form) return <div className="p-8 text-gray-500">{msg?.text || 'Se încarcă…'}</div>
  const nominees = stats?.nominees || []
  const link = (slug: string | null) => `https://addfame.ro/vot/${slug || ''}`

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-black text-gray-900">Votare · {form.title}</h1>
          <button className="px-3 py-1.5 rounded-lg border text-sm font-bold" onClick={async () => { await load(); await loadVotes() }}>Reîncarcă</button>
        </div>
        <p className="text-sm text-gray-500 mt-1">Pagina publică: <a className="text-indigo-600 font-semibold" href="/vot" target="_blank">addfame.ro/vot</a> · votanții confirmă pe email, un vot per email și per telefon.</p>
      </div>
      {msg && <div className={`rounded-xl px-4 py-3 text-sm font-semibold ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      <section className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
        <h2 className="font-black text-gray-900">Setări</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="text-sm font-semibold text-gray-700 flex flex-col gap-1">Titlu<input className="border rounded-xl px-3 py-2" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
          <label className="text-sm font-semibold text-gray-700 flex flex-col gap-1">Se încheie (ora României)<input type="datetime-local" className="border rounded-xl px-3 py-2" value={form.ends_at} onChange={e => setForm({ ...form, ends_at: e.target.value })} /></label>
          <label className="text-sm font-semibold text-gray-700 flex flex-col gap-1 md:col-span-2">Text sub titlu<input className="border rounded-xl px-3 py-2" value={form.intro} onChange={e => setForm({ ...form, intro: e.target.value })} /></label>
          <label className="text-sm font-semibold text-gray-700 flex flex-col gap-1 md:col-span-2">Link regulament<input className="border rounded-xl px-3 py-2" placeholder="https://addfame.ro/regulament-…" value={form.rules_url} onChange={e => setForm({ ...form, rules_url: e.target.value })} /></label>
        </div>
        <div className="grid md:grid-cols-3 gap-3">
          {form.prizes.map((p: any, i: number) => (
            <label key={p.place} className="text-sm font-semibold text-gray-700 flex flex-col gap-1">Premiu locul {p.place} ({p.label})
              <input className="border rounded-xl px-3 py-2" value={p.prize || ''} onChange={e => { const pr = [...form.prizes]; pr[i] = { ...p, prize: e.target.value }; setForm({ ...form, prizes: pr }) }} /></label>
          ))}
        </div>
        <div className="flex flex-wrap gap-5 text-sm font-semibold text-gray-700">
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })} />Votare pornită</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!form.show_results} onChange={e => setForm({ ...form, show_results: e.target.checked })} />Arată procentele pe pagina publică</label>
        </div>
        <button disabled={busy} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-sm disabled:opacity-50"
          onClick={() => run(() => adminSaveAward({ ...form, ends_at: new Date(form.ends_at).toISOString() }), 'Salvat.')}>Salvează</button>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <h2 className="font-black text-gray-900">Clasament ({nominees.length} nominalizați) · {stats?.total || 0} voturi confirmate</h2>
          <span className="text-xs text-gray-500">{stats?.pending || 0} în așteptarea confirmării pe email</span>
        </div>
        <div className="divide-y">
          {nominees.map((n: any, i: number) => (
            <div key={n.id} className="py-3 flex items-center gap-3 flex-wrap">
              <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-black ${n.votes > 0 && i === 0 ? 'bg-amber-400 text-amber-950' : n.votes > 0 && i === 1 ? 'bg-slate-300 text-slate-900' : n.votes > 0 && i === 2 ? 'bg-orange-300 text-orange-950' : 'bg-gray-100 text-gray-500'}`}>{i + 1}</span>
              {n.avatar ? <img src={n.avatar} alt="" className="w-10 h-10 rounded-full object-cover" /> : <div className="w-10 h-10 rounded-full bg-indigo-50" />}
              <div className="flex-1 min-w-[160px]"><b className="text-sm">{n.name}</b><div className="text-xs text-gray-500 break-all">{link(n.slug)}</div></div>
              <div className="text-right"><b className="text-lg tabular-nums">{n.votes}</b><div className="text-xs text-gray-500 tabular-nums">{stats?.total ? Math.round(n.votes * 100 / stats.total) : 0}%</div></div>
              <button className="text-xs font-bold px-3 py-1.5 rounded-lg border" onClick={() => { navigator.clipboard?.writeText(link(n.slug)).then(() => say(true, 'Link copiat.')).catch(() => {}) }}>Copiază linkul</button>
              <button className="text-xs font-bold px-3 py-1.5 rounded-lg border text-red-600" disabled={busy} onClick={() => run(() => adminRemoveNominee(n.id), 'Scos din listă.')}>Scoate</button>
            </div>
          ))}
        </div>
        <div className="relative">
          <input className="border rounded-xl px-3 py-2 w-full text-sm" placeholder="Caută un creator după nume, email sau slug ca să-l nominalizezi…" value={q} onChange={e => setQ(e.target.value)} />
          {found.length > 0 && (
            <div className="mt-2 border rounded-xl divide-y">
              {found.map(c => (
                <button key={c.id} className="w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 flex items-center gap-2" disabled={busy}
                  onClick={() => { setQ(''); setFound([]); run(() => adminAddNominee(form.id, c.id), `${c.name} a fost nominalizat.`) }}>
                  <b>{c.name}</b><span className="text-gray-500">{c.email}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        <h2 className="font-black text-gray-900">Anunțuri (clopoțel + push, fără email)</h2>
        <p className="text-sm text-gray-500">Fiecare anunț se trimite o singură dată. Pornește votarea înainte.</p>
        <div className="flex flex-wrap gap-3">
          <button disabled={busy || !!form.announced_nominees_at} className="px-4 py-2 rounded-xl bg-amber-500 text-white font-bold text-sm disabled:opacity-40"
            onClick={() => run(() => adminAnnounceAward(form.id, 'nominees'), 'Nominalizații au fost anunțați.')}>{form.announced_nominees_at ? 'Nominalizați anunțați ✓' : 'Anunță nominalizații'}</button>
          <button disabled={busy || !!form.announced_all_at} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-sm disabled:opacity-40"
            onClick={() => { if (window.confirm('Trimiți notificarea către toți creatorii aprobați?')) run(() => adminAnnounceAward(form.id, 'all'), 'Toți creatorii au fost anunțați.') }}>{form.announced_all_at ? 'Toți creatorii anunțați ✓' : 'Anunță toți creatorii'}</button>
        </div>
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <h2 className="font-black text-gray-900">Cine a votat</h2>
          <span className="text-xs text-gray-500">{votes.total} voturi în listă</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="border rounded-xl px-3 py-2 text-sm" value={vf.nomineeId} onChange={e => setVf({ ...vf, nomineeId: e.target.value, page: 0 })}>
            <option value="">Toți nominalizații</option>
            {nominees.map((n: any) => <option key={n.id} value={n.id}>{n.name}</option>)}
          </select>
          <select className="border rounded-xl px-3 py-2 text-sm" value={vf.status} onChange={e => setVf({ ...vf, status: e.target.value, page: 0 })}>
            <option value="confirmed">Confirmate</option>
            <option value="pending">Neconfirmate încă</option>
            <option value="void">Anulate</option>
            <option value="all">Confirmate + neconfirmate</option>
          </select>
          <input className="border rounded-xl px-3 py-2 text-sm flex-1 min-w-[180px]" placeholder="Caută după email sau telefon" value={vf.q} onChange={e => setVf({ ...vf, q: e.target.value, page: 0 })} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs uppercase tracking-wide text-gray-500"><th className="py-2 pr-3">Când</th><th className="py-2 pr-3">Pentru</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Telefon</th><th className="py-2 pr-3">Rețea (IP)</th><th className="py-2 pr-3">Status</th><th /></tr></thead>
            <tbody className="divide-y">
              {votes.votes.map((v: any) => (
                <tr key={v.id}>
                  <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{new Date(v.confirmed_at || v.created_at).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="py-2 pr-3 whitespace-nowrap font-semibold">{nominees.find((n: any) => n.id === v.nominee_id)?.name || '—'}</td>
                  <td className="py-2 pr-3 break-all">{v.email}</td>
                  <td className="py-2 pr-3 whitespace-nowrap tabular-nums">{v.phone_norm}</td>
                  <td className="py-2 pr-3 whitespace-nowrap"><code className="text-xs">{v.ip || '—'}</code></td>
                  <td className="py-2 pr-3 whitespace-nowrap">{v.status === 'confirmed' ? <span className="text-green-700 font-bold">confirmat</span> : v.status === 'pending' ? <span className="text-amber-700 font-bold">neconfirmat</span> : <span className="text-red-600 font-bold">anulat{v.void_reason === 'duplicate' ? ' (dublură)' : ''}</span>}</td>
                  <td className="py-2 text-right">{v.status !== 'void' && <button className="text-xs font-bold px-2.5 py-1 rounded-lg border text-red-600" disabled={busy} onClick={() => { if (window.confirm(`Anulezi votul de la ${v.email}?`)) run(() => adminVoidVote(v.id), 'Vot anulat.') }}>Anulează</button>}</td>
                </tr>
              ))}
              {votes.votes.length === 0 && <tr><td colSpan={7} className="py-4 text-center text-gray-400">Niciun vot aici deocamdată.</td></tr>}
            </tbody>
          </table>
        </div>
        {votes.total > votes.pageSize && (
          <div className="flex items-center gap-3 text-sm">
            <button className="px-3 py-1.5 rounded-lg border font-semibold disabled:opacity-40" disabled={vf.page === 0} onClick={() => setVf({ ...vf, page: vf.page - 1 })}>← Înapoi</button>
            <span className="text-gray-500">Pagina {vf.page + 1} din {Math.ceil(votes.total / votes.pageSize)}</span>
            <button className="px-3 py-1.5 rounded-lg border font-semibold disabled:opacity-40" disabled={(vf.page + 1) * votes.pageSize >= votes.total} onClick={() => setVf({ ...vf, page: vf.page + 1 })}>Înainte →</button>
          </div>
        )}
      </section>

      <section className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        <h2 className="font-black text-gray-900">De verificat: rețele cu 5+ voturi</h2>
        <p className="text-sm text-gray-500">O familie sau un birou pot vota legitim de pe aceeași rețea. Anulează doar dacă tiparul e clar fraudulos (zeci de voturi, toate pentru același creator, în câteva minute).</p>
        {(stats?.suspicious || []).length === 0 ? <p className="text-sm text-gray-400">Nimic suspect deocamdată.</p> : (
          <div className="divide-y">
            {stats.suspicious.map((s: any) => (
              <div key={s.ip} className="py-2 flex items-center gap-3 flex-wrap text-sm">
                <code className="text-xs bg-gray-100 px-2 py-1 rounded">{s.ip}</code>
                <b>{s.votes} voturi</b><span className="text-gray-500 flex-1">{s.detail}</span>
                <button className="text-xs font-bold px-3 py-1.5 rounded-lg border text-red-600" disabled={busy}
                  onClick={() => { if (window.confirm(`Anulezi toate cele ${s.votes} voturi de pe ${s.ip}?`)) run(() => adminVoidVotesByIp(form.id, s.ip), 'Voturile au fost anulate.') }}>Anulează voturile</button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
