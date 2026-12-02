'use client'

// Pagina campaniei (brand): „Vrei să vezi materialul înainte să fie postat?” — se poate schimba oricând.
// Se aplică influencerilor care n-au trimis încă linkul postării.
import { useState } from 'react'
import { setCampaignReviewRequired } from '@/app/actions/campaigns'
import { REVIEW_OPTIONS } from '@/lib/review-required'

export default function ReviewSettingCard({ campaignId, value }: { campaignId: string; value: boolean | null | undefined }) {
  const [v, setV] = useState<boolean | null>(typeof value === 'boolean' ? value : null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function pick(next: boolean) {
    if (busy || next === v) return
    setBusy(true); setErr('')
    const r: any = await setCampaignReviewRequired(campaignId, next)
    setBusy(false)
    if (r?.error) setErr(r.error); else setV(next)
  }

  return (
    <div className="card p-5 mb-5" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div>
        <p className="font-black text-base" style={{ margin: 0, color: '#14123a' }}>Vrei să vezi materialul înainte să fie postat?</p>
        <p className="text-xs" style={{ margin: '2px 0 0', color: '#6a6690' }}>
          {v === null ? 'Acum e opțional: influencerul îți poate trimite videoclipul, dar nu e obligat. Alege ce preferi.' : 'Poți schimba oricând. Se aplică influencerilor care n-au trimis încă linkul postării.'}
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
        {REVIEW_OPTIONS.map(o => {
          const on = v === o.v
          return (
            <button key={String(o.v)} type="button" onClick={() => pick(o.v)} disabled={busy} aria-pressed={on}
              style={{ textAlign: 'left', display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 14, cursor: busy ? 'default' : 'pointer', fontFamily: 'inherit',
                border: `2px solid ${on ? '#5a35e6' : '#e5e3f3'}`, background: on ? '#f1ecff' : '#fff', opacity: busy ? 0.7 : 1 }}>
              <span style={{ fontSize: 20, lineHeight: 1 }}>{o.icon}</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <b style={{ fontSize: 14, color: '#14123a' }}>{o.title}</b>
                <span style={{ fontSize: 12.5, lineHeight: 1.4, color: '#4a4770' }}>{o.desc}</span>
              </span>
            </button>
          )
        })}
      </div>
      {err && <p className="text-xs font-bold" style={{ margin: 0, color: '#b42318' }}>{err}</p>}
    </div>
  )
}
