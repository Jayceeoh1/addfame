'use client'

// Dashboard brand: „Cum se desfășoară o campanie pe Addfame.ro?”
// - la prima intrare în cont (după creare sau prima logare) se deschide singur, o dată per cont, pe acest browser;
// - apoi rămâne ca un card compact în dashboard, de unde se poate redeschide oricând.
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export const CAMPAIGN_STEPS: { title: string; text: string }[] = [
  { title: 'Crearea contului de brand', text: 'Vă înregistrați pe platforma Addfame.ro, unde veți avea acces la campaniile dumneavoastră.' },
  { title: 'Stabilirea campaniei', text: 'Stabilim împreună produsele, obiectivele, numărul de influenceri și nișele relevante pentru brand.' },
  { title: 'Crearea brief-ului', text: 'Echipa noastră propune direcții creative și realizează bannerul campaniei, pe baza cerințelor agreate.' },
  { title: 'Lansarea campaniei', text: 'Publicăm campania pe platformă, iar influencerii interesați se înscriu. Aveți acces în timp real la înscrieri și la profilurile acestora.' },
  { title: 'Selecția influencerilor', text: 'Dumneavoastră alegeți creatorii cu care doriți să colaborați, beneficiind și de recomandările echipei noastre.' },
  { title: 'Implementarea', text: 'Gestionăm comunicarea cu influencerii, transmiterea brief-urilor, expedierea produselor împreună cu brandul și respectarea termenelor.' },
  { title: 'Aprobarea materialelor', text: 'Conținutul realizat este transmis spre verificare și aprobare înainte de publicare.' },
  { title: 'Publicarea și monitorizarea', text: 'Influencerii publică materialele aprobate și încarcă linkurile pe platforma Addfame.ro.' },
  { title: 'Raportul final', text: 'Centralizăm materialele și rezultatele obținute în cadrul campaniei.' },
]

export const CAMPAIGN_PROCESS_NOTE = 'Pe tot parcursul colaborării, echipa Addfame se ocupă de managementul campaniei, astfel încât experiența dumneavoastră să fie cât mai simplă, transparentă și eficientă.'

const seenKey = (accountId: string) => `af_brand_process_seen_v1_${accountId}`

export default function CampaignProcess({ accountId }: { accountId?: string | null }) {
  const [open, setOpen] = useState(false)

  // prima intrare în cont → se deschide singur o dată
  useEffect(() => {
    if (!accountId) return
    try {
      if (!localStorage.getItem(seenKey(accountId))) setOpen(true)
    } catch { /* fără localStorage: nu insistăm */ }
  }, [accountId])

  function close() {
    setOpen(false)
    if (accountId) { try { localStorage.setItem(seenKey(accountId), '1') } catch { /* ok */ } }
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <>
      <style>{`
        .cp-card { padding: 18px 22px; display: flex; flex-direction: column; gap: 14px; }
        .cp-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .cp-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(9, minmax(0, 1fr)); gap: 8px; counter-reset: cp; }
        .cp-steps li { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .cp-steps li span.n { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 13px; background: #efeaff; color: #5a35e6; flex: none; }
        .cp-steps li b { font-size: 12.5px; line-height: 1.3; color: #14123a; font-weight: 700; }
        .cp-open { height: 38px; padding: 0 14px; border-radius: 10px; border: 1.5px solid #d8d5ec; background: #fff; color: #14123a; font-weight: 700; font-size: 14px; cursor: pointer; font-family: inherit; }
        .cp-open:hover { border-color: #5a35e6; color: #5a35e6; }
        @media (max-width: 1000px) { .cp-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 12px; } .cp-steps li { flex-direction: row; align-items: center; gap: 8px; } }
        @media (max-width: 560px) { .cp-steps { grid-template-columns: minmax(0, 1fr); } }

        .cp-ov { position: fixed; inset: 0; z-index: 200; background: rgba(20, 18, 58, .55); display: flex; align-items: center; justify-content: center; padding: 16px; }
        .cp-modal { background: #fff; border-radius: 22px; width: 100%; max-width: 640px; max-height: calc(100vh - 32px); display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 24px 60px rgba(20, 18, 58, .3); }
        .cp-mhead { padding: 20px 22px 14px; display: flex; gap: 12px; align-items: flex-start; justify-content: space-between; border-bottom: 1px solid #efedf8; }
        .cp-mhead h2 { margin: 0; font-size: 21px; line-height: 1.2; letter-spacing: -0.01em; color: #14123a; text-wrap: balance; font-family: var(--font-display, system-ui), system-ui, sans-serif; font-weight: 800; }
        .cp-x { width: 40px; height: 40px; flex: none; border-radius: 12px; border: 0; background: #f3f1fb; color: #14123a; display: grid; place-items: center; cursor: pointer; }
        .cp-body { padding: 16px 22px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
        .cp-row { display: grid; grid-template-columns: 32px minmax(0, 1fr); gap: 12px; position: relative; padding-bottom: 14px; }
        .cp-row:not(:last-child)::before { content: ''; position: absolute; left: 15px; top: 32px; bottom: 0; width: 2px; background: #ece7ff; }
        .cp-row .n { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-weight: 800; font-size: 14px; background: #5a35e6; color: #fff; }
        .cp-row b { display: block; font-size: 15px; color: #14123a; margin: 5px 0 2px; }
        .cp-row p { margin: 0; font-size: 14px; line-height: 1.5; color: #4a4770; }
        .cp-note { margin: 4px 0 0; padding: 12px 14px; border-radius: 14px; background: #f6f3ff; color: #2c2858; font-size: 14px; line-height: 1.5; font-weight: 600; }
        .cp-foot { padding: 14px 22px 18px; border-top: 1px solid #efedf8; display: flex; justify-content: flex-end; }
        .cp-ok { height: 46px; padding: 0 22px; border-radius: 12px; border: 0; background: #5a35e6; color: #fff; font-weight: 800; font-size: 15px; cursor: pointer; font-family: inherit; }
        @media (max-width: 560px) { .cp-ok { width: 100%; } }
      `}</style>

      <section className="bd-card cp-card" aria-labelledby="cp-title">
        <div className="cp-head">
          <h2 id="cp-title">Cum se desfășoară o campanie pe Addfame.ro?</h2>
          <button type="button" className="cp-open" onClick={() => setOpen(true)}>Vezi toți pașii</button>
        </div>
        <ol className="cp-steps">
          {CAMPAIGN_STEPS.map((s, i) => (
            <li key={i}><span className="n" aria-hidden="true">{i + 1}</span><b>{s.title}</b></li>
          ))}
        </ol>
      </section>

      {open && (
        <div className="cp-ov" onClick={e => { if (e.target === e.currentTarget) close() }}>
          <div className="cp-modal" role="dialog" aria-modal="true" aria-labelledby="cp-mtitle">
            <div className="cp-mhead">
              <h2 id="cp-mtitle">Cum se desfășoară o campanie pe Addfame.ro?</h2>
              <button type="button" className="cp-x" onClick={close} aria-label="Închide"><X size={18} /></button>
            </div>
            <div className="cp-body">
              {CAMPAIGN_STEPS.map((s, i) => (
                <div key={i} className="cp-row">
                  <span className="n" aria-hidden="true">{i + 1}</span>
                  <div><b>{s.title}</b><p>{s.text}</p></div>
                </div>
              ))}
              <p className="cp-note">{CAMPAIGN_PROCESS_NOTE}</p>
            </div>
            <div className="cp-foot">
              <button type="button" className="cp-ok" onClick={close}>Am înțeles</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
