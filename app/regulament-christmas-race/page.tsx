import Link from 'next/link'
import SitePage, { PageHero } from '@/components/site/SiteShell'

export const metadata = {
  title: 'Regulamentul concursului Christmas Race — AddFame',
  description: 'Regulamentul oficial al concursului Christmas Race organizat de ADD FAME DIGITAL S.R.L. pe platforma AddFame, 15 decembrie 2026 – 6 ianuarie 2027.',
}

const slug = (title: string) => 's-' + title.split('.')[0]

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="lg-sec">
    <h2 id={slug(title)}>{title}</h2>
    {children}
  </section>
)

const TOC = [
  '1. Organizatorul',
  '2. Perioada și aria',
  '3. Cine poate participa',
  '4. Cum se câștigă puncte',
  '5. Clasamentul',
  '6. Premiile',
  '7. Desemnarea câștigătorilor',
  '8. Descalificarea',
  '9. Taxe și impozite',
  '10. Datele personale',
  '11. Dispoziții finale',
]

const MISSIONS: [string, string, string][] = [
  ['Intrarea în aplicație', '10 puncte', 'o dată pe zi'],
  ['Cadoul zilei', 'între 5 și 30 de puncte, aleatoriu', 'o dată pe zi'],
  ['Întrebarea zilei (răspuns corect)', '15 puncte', 'o încercare pe zi'],
  ['Găsirea globului ascuns', '20 de puncte', 'o dată pe zi'],
  ['Prinderea spiridușului', '15 puncte', 'de cel mult 3 ori pe zi'],
  ['Spiridușul de aur', '100 de puncte', 'o singură dată în concurs'],
  ['7 zile consecutive de intrare în aplicație', '50 de puncte bonus', 'de cel mult 2 ori în concurs'],
  ['Un creator invitat devenit participant', '50 de puncte', 'pentru fiecare creator'],
  ['Un brand invitat și verificat', '100 de puncte', 'pentru fiecare brand'],
  ['Brandul invitat lansează și plătește o campanie', '500 de puncte', 'o dată pentru fiecare brand'],
  ['O colaborare finalizată și aprobată de brand', '50 de puncte', 'pentru fiecare colaborare'],
]

const PRIZES = ['Parfum Flora Essence Lavander', 'Parfum Candy Amour', 'Parfum Flights of Fancy', 'Parfum Lunar Whisper Candy', 'Parfum Cherry Fizz']

const LEGAL_CSS = `
.lg-layout{display:grid;grid-template-columns:240px minmax(0,1fr);gap:clamp(24px,4vw,56px);align-items:start}
.lg-toc{position:sticky;top:88px;padding:20px}
.lg-toc ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.lg-toc a{display:flex;align-items:center;min-height:40px;padding:6px 10px;border-radius:10px;color:var(--muted);text-decoration:none;font-size:14px;font-weight:600;line-height:1.3}
.lg-toc a:hover{background:#f3f0ff;color:var(--violet)}
.lg-sec h2{scroll-margin-top:88px}
.lg-sec:first-child h2{margin-top:0}
.lg-foot{max-width:760px;border-top:1px solid var(--line);margin-top:40px;padding-top:28px;display:flex;flex-wrap:wrap;gap:12px}
@media(max-width:960px){.lg-layout{grid-template-columns:minmax(0,1fr)}.lg-toc{position:static}}
`

export default function ChristmasRaceRulesPage() {
  return (
    <SitePage>
      <style>{LEGAL_CSS + '.lg-tbl{width:100%;border-collapse:collapse;font-size:14.5px}.lg-tbl th,.lg-tbl td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:top}.lg-tbl th{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}.lg-scroll{overflow-x:auto}'}</style>
      <PageHero eyebrow="Concurs" title="Regulamentul concursului „Christmas Race”">
        <p className="sp-meta" style={{ margin: 0 }}>15 decembrie 2026 – 6 ianuarie 2027 · Ultima actualizare: 22 decembrie 2026</p>
      </PageHero>

      <div className="af-wrap sp-section">
        <div className="lg-layout">
          <nav className="sp-card lg-toc" aria-label="Cuprins">
            <p className="af-eyebrow">Cuprins</p>
            <ol>
              {TOC.map(t => <li key={t}><a href={`#${slug(t)}`}>{t}</a></li>)}
            </ol>
          </nav>

          <div>
            <div className="sp-prose">
        <Section title="1. Organizatorul">
          <p>Concursul „Christmas Race” (denumit în continuare „Concursul”) este organizat de <strong>ADD FAME DIGITAL S.R.L.</strong>, CUI <strong>54992560</strong>, Reg. Com. <strong>J2026040984009</strong>, cu sediul în Bd. Nicolae Bălcescu, Bl. C5, Sc. B, Et. 2, Ap. 9, Municipiul Pitești, jud. Argeș, România (denumită în continuare „Organizatorul”).</p>
          <p>Concursul se desfășoară pe platforma AddFame (site-ul addfame.ro și aplicațiile AddFame pentru iPhone și Android), conform prezentului regulament. Regulamentul este disponibil gratuit, oricând, pe această pagină. Prin participare, participanții acceptă prevederile lui.</p>
        </Section>

        <Section title="2. Perioada și aria">
          <p>Concursul se desfășoară în perioada <strong>15 decembrie 2026, ora 00:00 – 6 ianuarie 2027, ora 23:59</strong> (ora României), pe teritoriul României.</p>
        </Section>

        <Section title="3. Cine poate participa">
          <p>Pot participa persoanele fizice cu vârsta de cel puțin 18 ani, care au un cont de creator pe AddFame <strong>aprobat</strong> și o adresă de livrare în România.</p>
          <p>Nu pot participa angajații și colaboratorii Organizatorului, nici rudele și afinii acestora până la gradul al II-lea inclusiv. Fiecare persoană participă cu un singur cont.</p>
          <p>Participarea este gratuită și nu implică nicio achiziție.</p>
        </Section>

        <Section title="4. Cum se câștigă puncte">
          <p>Participanții adună puncte de concurs prin misiunile de mai jos. Punctele de concurs sunt separate de Creator Score, nu au valoare bănească și nu pot fi transferate sau schimbate pe bani.</p>
          <div className="lg-scroll">
            <table className="lg-tbl">
              <thead><tr><th>Misiune</th><th>Puncte</th><th>Limită</th></tr></thead>
              <tbody>{MISSIONS.map(([m, p, l]) => <tr key={m}><td>{m}</td><td>{p}</td><td>{l}</td></tr>)}</tbody>
            </table>
          </div>
          <p><strong>Invitații.</strong> Se iau în calcul doar conturile create în perioada Concursului prin linkul personal de invitație al participantului. Un creator invitat aduce puncte după ce își confirmă adresa de e-mail, are nume, bio și nișe, își pune o poză de profil, un număr de telefon și un link real de Instagram sau TikTok și intră în aplicație. Fiecare persoană se numără o singură dată: un cont care are același Instagram, TikTok sau număr de telefon ca al participantului ori ca al unui alt creator invitat deja numărat nu aduce puncte. Un brand invitat aduce puncte după ce este verificat de echipa AddFame. Bonusul pentru campanie se acordă când brandul invitat plătește și lansează o campanie în perioada Concursului.</p>
          <p>Punctele se acordă și se verifică automat de platformă. Organizatorul poate ajusta punctajul sau limitele unei misiuni pe durata Concursului numai pentru viitor, cu anunț în aplicație; punctele deja câștigate rămân valabile.</p>
        </Section>

        <Section title="5. Clasamentul">
          <p>Clasamentul se actualizează în timp real în aplicație, pe pagina Concursului, unde sunt afișați primii 20 de participanți (prenumele și inițiala numelui), iar fiecare participant își vede propriul loc.</p>
          <p>La egalitate de puncte, este mai bine clasat participantul care a atins punctajul respectiv primul.</p>
        </Section>

        <Section title="6. Premiile">
          <p>Se acordă câte un premiu primilor 5 participanți din clasamentul final:</p>
          <ol>{PRIZES.map((p, i) => <li key={p}>Locul {i + 1}: {p}</li>)}</ol>
          <p>Premiile nu pot fi schimbate cu alte produse și nu se acordă contravaloarea lor în bani. Un participant poate câștiga un singur premiu.</p>
        </Section>

        <Section title="7. Desemnarea câștigătorilor">
          <p>Câștigătorii sunt primii 5 participanți din clasamentul final de la încheierea Concursului, după verificarea respectării prezentului regulament.</p>
          <p>Câștigătorii sunt anunțați până la <strong>9 ianuarie 2027</strong>, prin notificare în aplicație și prin e-mail, iar numele lor (prenumele și inițiala numelui) pot fi publicate pe platformă și pe rețelele sociale AddFame.</p>
          <p>Pentru validare, fiecare câștigător confirmă datele de livrare în <strong>7 zile</strong> de la anunț. Dacă un câștigător nu poate fi contactat, nu răspunde în acest termen sau nu îndeplinește condițiile, premiul se acordă următorului participant din clasament.</p>
          <p>Premiile se livrează gratuit, prin curier, la adresa din România confirmată de câștigător, în cel mult 30 de zile de la validare.</p>
        </Section>

        <Section title="8. Descalificarea">
          <p>Organizatorul poate descalifica un participant și poate anula punctele obținute necorespunzător, în special în cazul folosirii mai multor conturi, al conturilor false sau al invitațiilor fictive, al scripturilor sau al altor mijloace automate, al exploatării unor erori tehnice ori al încălcării Termenilor și Condițiilor AddFame.</p>
          <p>Participantul descalificat este informat la cerere despre motiv, la adresa de contact de mai jos.</p>
        </Section>

        <Section title="9. Taxe și impozite">
          <p>Organizatorul își asumă obligațiile fiscale care îi revin potrivit Codului fiscal pentru veniturile din premii, inclusiv calcularea, reținerea și plata impozitului atunci când valoarea unui premiu depășește pragul neimpozabil prevăzut de lege. Orice alte obligații fiscale revin câștigătorilor.</p>
        </Section>

        <Section title="10. Datele personale">
          <p>Pentru organizarea Concursului, Organizatorul prelucrează datele din contul de creator al participanților (nume, punctaj, activitate în concurs), iar pentru câștigători și datele de contact și de livrare. Datele sunt folosite pentru calcularea clasamentului, desemnarea câștigătorilor, livrarea premiilor și îndeplinirea obligațiilor legale, pe baza executării regulamentului și a obligațiilor legale ale Organizatorului.</p>
          <p>Detalii despre drepturile tale și modul de exercitare găsești în <Link href="/politica-de-confidentialitate">Politica de confidențialitate</Link>.</p>
        </Section>

        <Section title="11. Dispoziții finale">
          <p>Organizatorul poate modifica regulamentul pe durata Concursului, cu anunț pe această pagină și în aplicație; modificările se aplică de la data publicării. Concursul poate fi întrerupt sau încheiat înainte de termen numai în caz de forță majoră ori dacă continuarea nu mai este posibilă din motive independente de Organizator, cu anunț public.</p>
          <p>Eventualele reclamații se trimit la <a href="mailto:contact@addfame.ro">contact@addfame.ro</a> până la 15 ianuarie 2027. Litigiile se soluționează pe cale amiabilă, iar dacă acest lucru nu este posibil, de instanțele competente din România.</p>
        </Section>
            </div>

            <div className="lg-foot">
              <Link href="/influencer/concurs" className="af-btn af-btn-ghost af-btn-sm">Mergi la concurs</Link>
              <Link href="/termeni" className="af-btn af-btn-ghost af-btn-sm">Termeni și Condiții</Link>
            </div>
          </div>
        </div>
      </div>
    </SitePage>
  )
}
