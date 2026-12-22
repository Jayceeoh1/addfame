// Finalul conectării Instagram pornite din aplicația de iPhone (în Safari): spune rezultatul și trimite înapoi în aplicație.
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Conectare Instagram — AddFame', robots: { index: false } }

const ERR: Record<string, string> = {
  not_professional: 'Contul tău de Instagram trebuie să fie de tip Creator sau Business. În Instagram: Setări → Tip de cont și instrumente → Comută la cont profesional, apoi încearcă din nou din aplicație.',
  already_linked: 'Acest cont este deja conectat la alt cont AddFame.',
  scope: 'Nu ai bifat toate permisiunile. Încearcă din nou din aplicație și acceptă tot ce cere TikTok.',
  denied: 'Ai refuzat permisiunile cerute de Instagram. Poți încerca din nou oricând din aplicație.',
}

export default async function InstagramConnected({ searchParams }: { searchParams: Promise<{ instagram?: string; reason?: string; kind?: string; platform?: string }> }) {
  const sp = await searchParams
  const ok = sp.instagram === 'success'
  const where = sp.kind === 'brand' ? 'Setări' : 'Profil'
  const tt = sp.platform === 'tiktok'
  const name = tt ? 'TikTok' : 'Instagram'
  return (
    <main style={{ minHeight: '100vh', background: '#F6F5FB', color: '#17162A', fontFamily: 'system-ui, -apple-system, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{ maxWidth: 420, width: '100%', background: '#fff', border: '1px solid #E6E3F2', borderRadius: 24, padding: 28, display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'center', alignItems: 'center' }}>
        <div aria-hidden="true" style={{ width: 64, height: 64, borderRadius: 18, background: ok ? 'linear-gradient(45deg,#F9CE34 0%,#EE2A7B 50%,#6228D7 100%)' : '#ECE9F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {ok
            ? <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7" /></svg>
            : <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#5F5C75" strokeWidth="2.4" strokeLinecap="round"><path d="M12 7v6M12 17h.01" /><circle cx="12" cy="12" r="9" /></svg>}
        </div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{ok ? `${name} conectat!` : 'Conectarea nu a reușit'}</h1>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#4D4A63' }}>
          {ok ? `Urmăritorii tăi apar acum automat în ${where}, cu eticheta „${name} verificat”.` : (ERR[sp.reason || ''] || 'A apărut o problemă. Încearcă din nou din aplicație, iar dacă se repetă, scrie-ne la contact@addfame.ro.')}
        </p>
        <p style={{ margin: 0, padding: '12px 14px', borderRadius: 14, background: '#E9E6FF', color: '#3326A8', fontWeight: 700, fontSize: 15, lineHeight: 1.45 }}>
          Acum întoarce-te în aplicația AddFame. Pagina se actualizează singură.
        </p>
      </div>
    </main>
  )
}
