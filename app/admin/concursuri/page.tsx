'use client'
// Admin → Concursuri: concursurile sezoniere (Christmas Race, Valentine's, Easter Egg Hunt, ...),
// misiunile cu punctaje și limite, întrebările zilei, clasamentul cu contacte și descalificări.
import { useCallback, useEffect, useState } from 'react'
import {
  adminListChallenges, adminGetChallenge, adminSaveChallenge, adminSaveMissions, adminSaveQuiz, adminSetBan,
} from '@/app/actions/challenge'
import { challengeDays, fmtDay, type Mission } from '@/lib/challenge'

type Detail = Extract<Awaited<ReturnType<typeof adminGetChallenge>>, { success: true }>
type QuizItem = { day: string; question: string; options: string[]; correct: number; explanation: string }

const blank = (): any => ({ name: '', theme: 'christmas', starts_on: '', ends_on: '', enabled: false, top_n: 20, intro: '', rules_url: '', prizes: [1, 2, 3, 4, 5].map(p => ({ place: p, title: '' })) })

export default function AdminChallengesPage() {
  const [list, setList] = useState<any[]>([])
  const [themes, setThemes] = useState<{ key: string; label: string; emoji: string }[]>([])
  const [sel, setSel] = useState<string>('')
  const [d, setD] = useState<Detail | null>(null)
  const [form, setForm] = useState<any>(blank())
  const [missions, setMissions] = useState<Mission[]>([])
  const [quiz, setQuiz] = useState<QuizItem[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'setari' | 'misiuni' | 'intrebari' | 'clasament'>('setari')

  const loadList = useCallback(async () => {
    const r: any = await adminListChallenges()
    if (r?.error) { setMsg({ ok: false, text: r.error }); return }
    setList(r.challenges); setThemes(r.themes)
    if (!sel && r.challenges[0]) setSel(r.challenges[0].id)
  }, [sel])

  const loadOne = useCallback(async (id: string) => {
    if (!id) { setD(null); setForm(blank()); setMissions([]); setQuiz([]); return }
    const r: any = await adminGetChallenge(id)
    if (r?.error) { setMsg({ ok: false, text: r.error }); return }
    setD(r)
    const c = r.challenge
    setForm({ id: c.id, name: c.name, theme: c.theme, starts_on: c.starts_on, ends_on: c.ends_on, enabled: c.enabled, top_n: c.top_n, intro: c.intro || '', rules_url: c.rules_url || '', test_emails: (c.test_emails || []).join(', '), prizes: (c.prizes || []).length ? c.prizes : blank().prizes })
    setMissions(r.missions)
    setQuiz((r.quiz || []).map((q: any) => ({ day: q.day, question: q.question, options: [...(q.options || []), '', '', '', ''].slice(0, 4), correct: q.correct, explanation: q.explanation || '' })))
  }, [])

  useEffect(() => { loadList() }, [loadList])
  useEffect(() => { if (sel !== 'new') loadOne(sel) }, [sel, loadOne])

  const flash = (ok: boolean, text: string) => { setMsg({ ok, text }); setTimeout(() => setMsg(null), 4000) }

  async function saveSettings() {
    setBusy(true)
    const r: any = await adminSaveChallenge({ ...form, top_n: Number(form.top_n) })
    setBusy(false)
    if (r?.error) return flash(false, r.error)
    flash(true, 'Concursul a fost salvat.')
    await loadList(); setSel(r.id); loadOne(r.id)
  }
  async function saveMissions() {
    if (!form.id) return
    setBusy(true)
    const r: any = await adminSaveMissions(form.id, missions)
    setBusy(false)
    r?.error ? flash(false, r.error) : flash(true, 'Misiunile au fost salvate.')
  }
  async function saveQuiz() {
    if (!form.id) return
    setBusy(true)
    const r: any = await adminSaveQuiz(form.id, quiz.map(q => ({ ...q, options: q.options.filter(o => o.trim()) })))
    setBusy(false)
    r?.error ? flash(false, r.error) : flash(true, `Am salvat ${r.saved} întrebări.`)
  }
  async function ban(id: string, banned: boolean) {
    if (!form.id) return
    const r: any = await adminSetBan(form.id, id, banned, banned ? 'Descalificat din admin' : undefined)
    if (r?.error) return flash(false, r.error)
    loadOne(form.id)
  }

  const setM = (i: number, patch: Partial<Mission>) => setMissions(ms => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)))
  const setQ = (i: number, patch: Partial<QuizItem>) => setQuiz(qs => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const missingQuizDays = form.starts_on && form.ends_on ? challengeDays(form).filter(day => !quiz.some(q => q.day === day)) : []

  const input = 'w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-violet-500'
  const numIn = 'w-20 rounded-lg border border-gray-200 px-2 py-1.5 text-sm'

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-gray-900">🏆 Concursuri</h1>
          <p className="text-sm text-gray-500">Christmas Race, Valentine’s, Easter Egg Hunt… Punctele de concurs sunt separate de Creator Score.</p>
        </div>
        <div className="flex gap-2">
          <select className={input + ' w-64'} value={sel} onChange={e => { setSel(e.target.value); if (e.target.value === 'new') { setD(null); setForm(blank()); setMissions([]); setQuiz([]); setTab('setari') } }}>
            {list.map(c => <option key={c.id} value={c.id}>{c.name} · {c.starts_on} {c.enabled ? '' : '(oprit)'}</option>)}
            <option value="new">＋ Concurs nou</option>
          </select>
        </div>
      </div>

      {msg && <div className={`rounded-xl px-4 py-2.5 text-sm font-bold ${msg.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{msg.text}</div>}

      {d && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Participanți" value={d.board.length ? String(d.board.length) + (d.board.length >= 100 ? '+' : '') : '0'} />
          <Stat label="Au intrat azi" value={String(d.todayPlayers)} />
          <Stat label="Lider" value={d.board[0] ? `${d.board[0].name.split(' ')[0]} · ${d.board[0].points}` : '—'} />
          <Stat label="Descalificați" value={String(d.bans.length)} />
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto">
        {([['setari', 'Setări și premii'], ['misiuni', 'Misiuni și puncte'], ['intrebari', 'Întrebările zilei'], ['clasament', 'Clasament']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} disabled={!form.id && k !== 'setari'}
            className={`px-4 py-2 rounded-xl text-sm font-black whitespace-nowrap disabled:opacity-40 ${tab === k ? 'bg-violet-600 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}>{l}</button>
        ))}
      </div>

      {tab === 'setari' && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Nume"><input className={input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Christmas Race" /></Field>
            <Field label="Temă">
              <select className={input} value={form.theme} onChange={e => setForm({ ...form, theme: e.target.value })}>
                {themes.map(t => <option key={t.key} value={t.key}>{t.emoji} {t.label}</option>)}
              </select>
            </Field>
            <Field label="Începe"><input type="date" className={input} value={form.starts_on} onChange={e => setForm({ ...form, starts_on: e.target.value })} /></Field>
            <Field label="Se termină (inclusiv)"><input type="date" className={input} value={form.ends_on} onChange={e => setForm({ ...form, ends_on: e.target.value })} /></Field>
            <Field label="Câți apar în clasament"><input type="number" min={3} max={100} className={input} value={form.top_n} onChange={e => setForm({ ...form, top_n: e.target.value })} /></Field>
            <Field label="Link regulament"><input className={input} value={form.rules_url} onChange={e => setForm({ ...form, rules_url: e.target.value })} placeholder="https://addfame.ro/regulament-christmas-race" /></Field>
            <Field label="Text scurt (apare sus pe pagină și în anunț)" wide><textarea rows={2} className={input} value={form.intro} onChange={e => setForm({ ...form, intro: e.target.value })} /></Field>
          </div>
          <div>
            <p className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2">Premii</p>
            <div className="space-y-2">
              {form.prizes.map((p: any, i: number) => (
                <div key={i} className="flex gap-2 items-center">
                  <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 grid place-items-center font-black text-sm flex-none">{p.place}</span>
                  <input className={input} value={p.title} placeholder="ex. Parfum Dior Sauvage 100 ml" onChange={e => setForm({ ...form, prizes: form.prizes.map((x: any, j: number) => j === i ? { ...x, title: e.target.value } : x) })} />
                  <input className={input} value={p.image || ''} placeholder="Link poză (opțional)" onChange={e => setForm({ ...form, prizes: form.prizes.map((x: any, j: number) => j === i ? { ...x, image: e.target.value } : x) })} />
                </div>
              ))}
              <button className="text-sm font-black text-violet-700" onClick={() => setForm({ ...form, prizes: [...form.prizes, { place: form.prizes.length + 1, title: '' }] })}>＋ Încă un premiu</button>
            </div>
          </div>
          <Field label="Conturi de test (văd concursul chiar dacă e oprit)"><input className={input} value={form.test_emails || ''} onChange={e => setForm({ ...form, test_emails: e.target.value })} placeholder="email1@exemplu.ro, email2@exemplu.ro" /></Field>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })} /> Concurs pornit (apare creatorilor cu 14 zile înainte de start)</label>
          {!form.id && <p className="text-xs text-gray-500">La un concurs nou se copiază misiunile și punctajele ultimului concurs; le poți schimba după salvare.</p>}
          <button disabled={busy} onClick={saveSettings} className="px-5 py-2.5 rounded-xl bg-violet-600 text-white font-black text-sm disabled:opacity-50">{busy ? 'Se salvează…' : 'Salvează'}</button>
        </section>
      )}

      {tab === 'misiuni' && form.id && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
          <p className="text-sm text-gray-500">„Max” se folosește doar la cadoul zilei (puncte aleatorii între Puncte și Max). Limitele goale = fără limită.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead><tr className="text-left text-xs text-gray-400 uppercase"><th className="py-2 pr-2">Pornită</th><th className="py-2 pr-2">Misiune</th><th className="py-2 pr-2">Puncte</th><th className="py-2 pr-2">Max</th><th className="py-2 pr-2">Pe zi</th><th className="py-2">Pe concurs</th></tr></thead>
              <tbody>
                {missions.map((m, i) => (
                  <tr key={m.key} className="border-t border-gray-100 align-top">
                    <td className="py-2 pr-2"><input type="checkbox" checked={m.enabled} onChange={e => setM(i, { enabled: e.target.checked })} /></td>
                    <td className="py-2 pr-2 space-y-1">
                      <input className={input} value={m.title} onChange={e => setM(i, { title: e.target.value })} />
                      <input className={input + ' text-xs text-gray-500'} value={m.description || ''} onChange={e => setM(i, { description: e.target.value })} />
                      <span className="text-[11px] text-gray-400">{m.key}</span>
                    </td>
                    <td className="py-2 pr-2"><input type="number" className={numIn} value={m.points} onChange={e => setM(i, { points: Number(e.target.value) })} /></td>
                    <td className="py-2 pr-2">{m.key === 'daily_gift' ? <input type="number" className={numIn} value={m.points_max ?? ''} onChange={e => setM(i, { points_max: e.target.value === '' ? null : Number(e.target.value) })} /> : <span className="text-gray-300">—</span>}</td>
                    <td className="py-2 pr-2"><input type="number" className={numIn} value={m.daily_limit ?? ''} onChange={e => setM(i, { daily_limit: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                    <td className="py-2"><input type="number" className={numIn} value={m.total_limit ?? ''} onChange={e => setM(i, { total_limit: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button disabled={busy} onClick={saveMissions} className="px-5 py-2.5 rounded-xl bg-violet-600 text-white font-black text-sm disabled:opacity-50">{busy ? 'Se salvează…' : 'Salvează misiunile'}</button>
        </section>
      )}

      {tab === 'intrebari' && form.id && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          {missingQuizDays.length > 0 && (
            <div className="rounded-xl bg-amber-50 text-amber-800 text-sm p-3">
              Lipsesc întrebări pentru {missingQuizDays.length} {missingQuizDays.length === 1 ? 'zi' : 'zile'}.{' '}
              <button className="font-black underline" onClick={() => setQuiz(q => [...q, ...missingQuizDays.map(day => ({ day, question: '', options: ['', '', '', ''], correct: 0, explanation: '' }))].sort((a, b) => a.day.localeCompare(b.day)))}>Adaugă rânduri pentru toate zilele</button>
            </div>
          )}
          {quiz.map((q, i) => (
            <div key={q.day + i} className="rounded-xl border border-gray-200 p-3 space-y-2">
              <div className="flex gap-2 items-center">
                <input type="date" className={input + ' w-44'} value={q.day} onChange={e => setQ(i, { day: e.target.value })} />
                <span className="text-xs text-gray-400">{q.day ? fmtDay(q.day) : ''}</span>
                <button className="ml-auto text-xs font-black text-red-600" onClick={() => setQuiz(qs => qs.filter((_, j) => j !== i))}>Șterge</button>
              </div>
              <input className={input} value={q.question} placeholder="Întrebarea" onChange={e => setQ(i, { question: e.target.value })} />
              <div className="grid sm:grid-cols-2 gap-2">
                {q.options.map((o, k) => (
                  <label key={k} className="flex items-center gap-2">
                    <input type="radio" name={`c-${i}`} checked={q.correct === k} onChange={() => setQ(i, { correct: k })} title="Răspunsul corect" />
                    <input className={input} value={o} placeholder={`Varianta ${k + 1}`} onChange={e => setQ(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} />
                  </label>
                ))}
              </div>
              <input className={input + ' text-xs'} value={q.explanation} placeholder="Explicație după răspuns (opțional)" onChange={e => setQ(i, { explanation: e.target.value })} />
            </div>
          ))}
          <div className="flex gap-2">
            <button className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-black" onClick={() => setQuiz(q => [...q, { day: '', question: '', options: ['', '', '', ''], correct: 0, explanation: '' }])}>＋ Întrebare</button>
            <button disabled={busy} onClick={saveQuiz} className="px-5 py-2.5 rounded-xl bg-violet-600 text-white font-black text-sm disabled:opacity-50">{busy ? 'Se salvează…' : 'Salvează întrebările'}</button>
          </div>
          <p className="text-xs text-gray-500">Bifa din stânga marchează răspunsul corect. Creatorul are o singură încercare pe zi.</p>
        </section>
      )}

      {tab === 'clasament' && d && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead><tr className="text-left text-xs text-gray-400 uppercase"><th className="py-2 pr-2">Loc</th><th className="py-2 pr-2">Creator</th><th className="py-2 pr-2">Puncte</th><th className="py-2 pr-2">Invitații</th><th className="py-2 pr-2">Contact</th><th className="py-2"></th></tr></thead>
              <tbody>
                {d.board.map((r: any) => (
                  <tr key={r.influencer_id} className="border-t border-gray-100">
                    <td className="py-2 pr-2 font-black">{r.rank}</td>
                    <td className="py-2 pr-2 font-bold">{r.name}{r.instagram ? <span className="text-gray-400 font-normal"> · @{r.instagram}</span> : null}</td>
                    <td className="py-2 pr-2 font-black">{r.points}</td>
                    <td className="py-2 pr-2 text-xs text-gray-600 whitespace-nowrap">{r.refs?.creators || 0} creatori · {r.refs?.brands || 0} branduri · {r.refs?.launched || 0} cu campanie</td>
                    <td className="py-2 pr-2 text-xs text-gray-500">{[r.email, r.phone].filter(Boolean).join(' · ')}</td>
                    <td className="py-2 text-right"><button onClick={() => ban(r.influencer_id, true)} className="text-xs font-black text-red-600">Descalifică</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.board.length === 0 && <p className="text-sm text-gray-400">Încă nu are nimeni puncte.</p>}
          </div>
          {d.bans.length > 0 && (
            <div>
              <p className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2">Descalificați</p>
              {d.bans.map((b: any) => (
                <div key={b.influencer_id} className="flex items-center gap-3 text-sm py-1">
                  <span className="font-bold">{b.name}</span><span className="text-xs text-gray-400">{b.reason || ''}</span>
                  <button onClick={() => ban(b.influencer_id, false)} className="ml-auto text-xs font-black text-violet-700">Readu în concurs</button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return <label className={`block ${wide ? 'sm:col-span-2' : ''}`}><span className="block text-xs font-black text-gray-500 uppercase tracking-wider mb-1.5">{label}</span>{children}</label>
}
function Stat({ label, value }: { label: string; value: string }) {
  return <div className="bg-white rounded-2xl border border-gray-200 px-4 py-3"><p className="text-xs text-gray-400 font-bold">{label}</p><p className="text-lg font-black text-gray-900 truncate">{value}</p></div>
}
