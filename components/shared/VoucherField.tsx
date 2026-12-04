'use client'

// Brand / admin: câmpul în care trimiți influencerului voucherul sau codul (campanii cu produs digital).
import { useState } from 'react'
import { setCollabVoucher } from '@/app/actions/vouchers'

export default function VoucherField({ collabId, value, onSaved }: { collabId: string; value?: string | null; onSaved?: (code: string | null) => void }) {
  const [code, setCode] = useState(value || '')
  const [saved, setSaved] = useState(value || '')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)

  async function save() {
    if (busy) return
    setBusy(true); setMsg(null)
    const r: any = await setCollabVoucher(collabId, code)
    setBusy(false)
    if (r?.error) { setMsg({ ok: false, t: r.error }); return }
    setSaved(code.trim()); onSaved?.(r.code)
    setMsg({ ok: true, t: r.code ? 'Trimis. Creatorul a primit o notificare.' : 'Voucherul a fost șters.' })
  }

  return (
    <div style={{ marginTop: 12, padding: 12, borderRadius: 12, border: '1.5px solid #ddd2ff', background: '#f6f3ff', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <p style={{ margin: 0, fontSize: 12, fontWeight: 900, color: '#4a2fb0' }}>🎟️ Voucher / cod pentru creator</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input value={code} onChange={e => { setCode(e.target.value); setMsg(null) }} maxLength={500}
          placeholder="Ex.: codul voucherului sau linkul de activare"
          style={{ flex: '1 1 220px', minWidth: 0, height: 40, padding: '0 12px', borderRadius: 10, border: '1.5px solid #ddd2ff', fontSize: 14, fontFamily: 'inherit', background: '#fff' }} />
        <button type="button" onClick={save} disabled={busy || code.trim() === saved}
          style={{ height: 40, padding: '0 16px', borderRadius: 10, border: 0, fontWeight: 800, fontSize: 13, fontFamily: 'inherit',
            background: busy || code.trim() === saved ? '#e5e0f7' : '#5a35e6', color: busy || code.trim() === saved ? '#7a76a0' : '#fff', cursor: busy || code.trim() === saved ? 'default' : 'pointer' }}>
          {busy ? 'Se trimite…' : saved ? 'Actualizează' : 'Trimite voucherul'}
        </button>
      </div>
      {msg && <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: msg.ok ? '#1e7b34' : '#b42318' }}>{msg.t}</p>}
    </div>
  )
}
