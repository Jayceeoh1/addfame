'use client'

// Dashboard brand: „Ce spun creatorii despre tine” — nota medie din toate campaniile + ultimele recenzii.
// Apare doar după ce brandul a primit cel puțin o recenzie de la un creator.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Star } from 'lucide-react'
import { getBrandCreatorFeedback, type CreatorFeedback } from '@/app/actions/brand-feedback'

const fmt = (iso: string) => new Date(iso).toLocaleDateString('ro-RO', { day: 'numeric', month: 'short' })

function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2 }} aria-label={`${n} din 5 stele`}>
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} size={size} fill={i <= Math.round(n) ? '#f5a524' : 'none'} color={i <= Math.round(n) ? '#f5a524' : '#d6d3ea'} strokeWidth={2} />
      ))}
    </span>
  )
}

export default function CreatorFeedbackCard() {
  const [data, setData] = useState<CreatorFeedback | null>(null)

  useEffect(() => {
    getBrandCreatorFeedback(5).then(r => { if ('success' in r) setData(r.data) }).catch(() => {})
  }, [])

  if (!data || data.count === 0) return null

  return (
    <section className="bd-card" style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <style>{`
        .cf-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .cf-avg { display: flex; align-items: center; gap: 10px; }
        .cf-avg b { font-size: 28px; font-weight: 900; color: #14123a; line-height: 1; }
        .cf-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 10px; }
        .cf-item { background: #f7f6fd; border-radius: 16px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
        .cf-who { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .cf-av { width: 30px; height: 30px; border-radius: 50%; flex: none; object-fit: cover; background: linear-gradient(135deg,#22c8f0,#5a35e6); color: #fff; display: grid; place-items: center; font-weight: 900; font-size: 13px; }
        .cf-name { font-weight: 800; font-size: 13.5px; color: #14123a; }
        .cf-camp { font-size: 12px; color: #6a6690; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cf-txt { font-size: 13.5px; color: #34315a; line-height: 1.5; margin: 0; overflow-wrap: anywhere; }
      `}</style>

      <div className="cf-head">
        <div>
          <h2 style={{ margin: 0 }}>Ce spun creatorii despre tine</h2>
          <p className="bd-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>Feedbackul lăsat de creatori după colaborări, din toate campaniile tale.</p>
        </div>
        <div className="cf-avg">
          <b>{data.avg.toLocaleString('ro-RO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Stars n={data.avg} size={16} />
            <span className="bd-muted" style={{ fontSize: 12 }}>{data.count} {data.count === 1 ? 'recenzie' : 'recenzii'}</span>
          </span>
        </div>
      </div>

      <div className="cf-list">
        {data.items.map((r, i) => (
          <div className="cf-item" key={i}>
            <div className="cf-who">
              {r.avatar
                ? <img className="cf-av" src={r.avatar} alt="" />
                : <span className="cf-av">{r.creator.charAt(0).toUpperCase()}</span>}
              <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <span className="cf-name">{r.creator}</span>
                <Link href={`/brand/campaigns/${r.campaign_id}`} className="cf-camp" style={{ textDecoration: 'none' }}>{r.campaign} · {fmt(r.created_at)}</Link>
              </span>
            </div>
            <Stars n={r.rating} />
            {r.comment
              ? <p className="cf-txt">„{r.comment}”</p>
              : <p className="cf-txt bd-muted" style={{ fontStyle: 'italic' }}>Fără comentariu</p>}
          </div>
        ))}
      </div>
    </section>
  )
}
