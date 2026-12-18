import { confirmAwardVote } from '@/app/actions/awards'
import { fontVars } from '@/lib/fonts'
import RememberVote from '@/components/vote/RememberVote'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Confirmarea votului — AddFame', robots: { index: false } }

export default async function ConfirmVote({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  const r: any = await confirmAwardVote(String(t || ''))
  const ok = !!r?.ok
  const name = (r?.name?.name as string | undefined) || 'creatorul ales'
  const back = r?.name?.slug ? `/vot/${r.name.slug}` : '/vot'
  return (
    <main className={fontVars} style={{ minHeight: '100vh', background: '#0E0B1F', backgroundImage: 'radial-gradient(ellipse 80% 50% at 50% 0%, rgba(242,201,76,.18), transparent 70%)', color: '#F4F1FF', fontFamily: 'var(--font-body), system-ui, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      {ok && <RememberVote awardId={r.awardId} nomineeId={r.nomineeId} name={name} />}
      <div style={{ maxWidth: 440, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 14 }}>
        <img src="/concurs/christmas/trofeu.webp" alt="" width={160} height={160} style={{ filter: ok ? 'drop-shadow(0 16px 36px rgba(242,201,76,.4))' : 'grayscale(1) opacity(.5)' }} />
        <h1 style={{ margin: 0, fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: 32, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.6px' }}>
          {ok ? (r.already ? 'Votul era deja confirmat' : 'Gata, ai votat!') : 'Votul nu a fost confirmat'}
        </h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: '#C9C3E3' }}>
          {ok ? <>Votul tău pentru <b style={{ color: '#F2C94C' }}>{name}</b> a fost înregistrat. Mulțumim!</> : r?.error}
        </p>
        {ok && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#C9C3E3' }}>Vrei s-o ajuți și mai mult? Trimite linkul de vot prietenilor.</p>}
        <a href={back} style={{ marginTop: 8, width: '100%', minHeight: 52, borderRadius: 14, background: '#F2C94C', color: '#241A00', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
          {ok ? 'Înapoi la votare' : 'Încearcă din nou'}
        </a>
      </div>
    </main>
  )
}
