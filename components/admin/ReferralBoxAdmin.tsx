'use client'
// Admin → Puncte: invitații influencerilor — +15 puncte pentru ambii la prima colaborare finalizată a celui invitat,
// Mystery Box la 50 de invitați activi. Aici vezi cine l-a câștigat (îl trimite echipa) și cine e aproape.
import { useEffect, useState } from 'react'
import { adminGetReferrals, type ReferrerRow } from '@/app/actions/referral-admin'

export default function ReferralBoxAdmin() {
  const [rows, setRows] = useState<ReferrerRow[] | null>(null)
  const [boxAt, setBoxAt] = useState(50)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    adminGetReferrals().then((r: any) => { if (r?.error) setErr(r.error); else { setRows(r.rows); setBoxAt(r.boxAt) } }).catch(() => setErr('Nu am putut încărca invitațiile.'))
  }, [])

  const winners = (rows || []).filter(r => r.boxAt)
  return (
    <div className="rounded-2xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-amber-50 p-4 mb-6">
      <p className="text-xs font-black text-violet-800 uppercase tracking-wider mb-1">📦 Invită prieteni · Mystery Box</p>
      <p className="text-sm font-black text-gray-900 mb-1">+15 puncte pentru amândoi la prima colaborare finalizată a celui invitat · Mystery Box la {boxAt} de invitați activi</p>
      <p className="text-xs text-gray-500 mb-3">Câștigătorii primesc notificare că îi contactează echipa. Trimiteți voi cadoul.</p>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {!rows && !err && <p className="text-sm text-gray-400">Se încarcă…</p>}
      {rows && (
        <>
          <p className="text-sm font-black text-gray-900 mb-2">{winners.length ? `🎉 ${winners.length} ${winners.length === 1 ? 'câștigător' : 'câștigători'} de trimis` : 'Niciun Mystery Box câștigat încă'}</p>
          {rows.length === 0 ? <p className="text-sm text-gray-400">Încă nu s-a înscris nimeni prin invitație.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-gray-400 uppercase"><th className="py-1 pr-3">Creator</th><th className="py-1 pr-3">Activi</th><th className="py-1 pr-3">Înscriși</th><th className="py-1 pr-3">Mystery Box</th><th className="py-1">Contact</th></tr></thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.id} className="border-t border-gray-100">
                      <td className="py-1.5 pr-3 font-bold text-gray-900">{r.name}</td>
                      <td className="py-1.5 pr-3">{r.active}/{boxAt}</td>
                      <td className="py-1.5 pr-3 text-gray-500">{r.total}</td>
                      <td className="py-1.5 pr-3">{r.boxAt ? <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-black">Câștigat {new Date(r.boxAt).toLocaleDateString('ro-RO')}</span> : <span className="text-xs text-gray-400">încă {Math.max(0, boxAt - r.active)}</span>}</td>
                      <td className="py-1.5 text-xs text-gray-500">{r.boxAt ? [r.email, r.phone].filter(Boolean).join(' · ') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
