import { confirmAwardVote } from '@/app/actions/awards'
import { fontVars } from '@/lib/fonts'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Confirmarea votului — AddFame', robots: { index: false } }

export default async function ConfirmVote({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  const r: any = await confirmAwardVote(String(t || ''))
  const ok = !!r?.ok
  const name = r?.name?.name as string | undefined
  const share = r?.name?.slug ? `/vot/${r.name.slug}` : '/vot'
  return (
    <main className={fontVars} style={{ minHeight: '100vh', background: '#F6F5FB', color: '#17162A', fontFamily: 'var(--font-body), system-ui, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ maxWidth: 440, width: '100%', background: '#fff', border: '1px solid #E6E3F2', borderRadius: 20, padding: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h1 style={{ margin: 0, fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: 26, fontWeight: 800 }}>
          {ok ? (r.already ? 'Votul era deja confirmat' : 'Gata, ai votat!') : 'Votul nu a fost confirmat'}
        </h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#4D4A63' }}>
          {ok ? `Votul tău pentru ${name || 'creatorul ales'} a fost înregistrat. Mulțumim!` : r?.error}
        </p>
        {ok && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#4D4A63' }}>Vrei să-l ajuți și mai mult? Trimite linkul de vot prietenilor.</p>}
        <a href={share} style={{ marginTop: 6, minHeight: 48, borderRadius: 14, background: '#4B3BD6', color: '#fff', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
          {ok ? 'Înapoi la votare' : 'Încearcă din nou'}
        </a>
      </div>
    </main>
  )
}
