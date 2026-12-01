'use client'

// Dashboard: intrarea în quiz-ul de 1 Decembrie. Apare doar cât timp adminul îl ține pornit.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getQuizState } from '@/app/actions/quiz-1dec'
import { typeById, QUIZ_POINTS, QUIZ_TYPES } from '@/lib/quiz-1dec'

export default function Quiz1DecCard() {
  const [st, setSt] = useState<any>(null)
  useEffect(() => { getQuizState().then(setSt).catch(() => {}) }, [])
  if (!st?.enabled) return null
  const played = st.result ? typeById(st.result.typeId) : null
  return (
    <Link href="/influencer/quiz-1-decembrie" className="rqc" aria-label="Quiz de 1 Decembrie">
      <style>{`
        .rqc { position: relative; overflow: hidden; display: flex; flex-wrap: wrap; align-items: center; gap: 14px 18px; padding: 18px 22px 18px 34px; border-radius: 20px; text-decoration: none; color: #fff; min-height: 0; background: #10224f; transition: transform .15s; }
        .rqc:hover { transform: translateY(-2px); }
        .rqc-flag { position: absolute; left: 0; top: 0; bottom: 0; width: 12px; display: grid; grid-template-rows: repeat(3, 1fr); }
        .rqc-flag i:nth-child(1) { background: #1f3fa8 } .rqc-flag i:nth-child(2) { background: #f5c400 } .rqc-flag i:nth-child(3) { background: #d0202f }
        .rqc-cast { flex: none; display: flex; }
        .rqc-cast img { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; object-position: 50% 10%; border: 2px solid #fff; margin-left: -10px; display: block; }
        .rqc-cast img:first-child { margin-left: 0; }
        .rqc-txt { flex: 1 1 220px; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
        .rqc-tag { font-size: 12px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #f5c400; }
        .rqc-t { font-family: var(--font-display, system-ui), system-ui, sans-serif; font-size: 21px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
        .rqc-s { font-size: 14px; color: #c9d3f0; }
        .rqc-cta { flex: none; box-sizing: border-box; display: inline-flex; align-items: center; height: 44px; padding: 0 16px; border-radius: 12px; background: #fff; color: #10224f; font-weight: 800; font-size: 14px; }
        @media (max-width: 640px) { .rqc { padding: 18px 18px 18px 28px; } .rqc-cast { order: -1; flex: 0 0 100%; justify-content: center; } .rqc-txt { flex: 0 0 100%; text-align: center; align-items: center; } .rqc-cta { flex: 0 0 100%; justify-content: center; } }
      `}</style>
      <span className="rqc-flag" aria-hidden="true"><i /><i /><i /></span>
      <div className="rqc-cast" aria-hidden="true">
        {(played ? [played] : QUIZ_TYPES).map(t => <img key={t.id} src={t.img} alt="" style={{ background: t.bg, ...(played ? { width: 72, height: 72 } : {}) }} />)}
      </div>
      <div className="rqc-txt">
        <span className="rqc-tag">Quiz de 1 Decembrie</span>
        <span className="rqc-t">{played ? `Tu ești ${played.name}` : 'Ce fel de creator român ești?'}</span>
        <span className="rqc-s">{played ? 'Postează-ți rezultatul pe Story și dă tag @addfame.ro.' : `8 întrebări, un minut${st.approved ? ` · +${QUIZ_POINTS} puncte Creator Score` : ''}`}</span>
      </div>
      <span className="rqc-cta">{played ? 'Vezi rezultatul' : 'Află ce creator ești'}</span>
    </Link>
  )
}
