import Link from 'next/link'
import SitePage, { PageHero } from '@/components/site/SiteShell'

export const metadata = {
  title: 'Regulamentul votării „Creatorul anului 2026” — AddFame',
  description: 'Regulamentul oficial al votării publice „Creatorul anului 2026” organizate de ADD FAME DIGITAL S.R.L. pe addfame.ro, până pe 1 ianuarie 2027.',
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
  '2. Perioada',
  '3. Nominalizații',
  '4. Cine poate vota și cum',
  '5. Premiile',
  '6. Desemnarea câștigătorilor',
  '7. Voturi nevalide și descalificare',
  '8. Taxe și impozite',
  '9. Datele personale',
  '10. Dispoziții finale',
]

const PRIZES = [
  'Locul 1 (Gold): Trofeul Gold AddFame.ro și un set de produse The Body Shop',
  'Locul 2 (Silver): Trofeul Silver AddFame.ro și un set de produse The Body Shop',
  'Locul 3 (Bronze): Trofeul Bronze AddFame.ro și un set de produse The Body Shop',
]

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

export default function VoteRulesPage() {
  return (
    <SitePage>
      <style>{LEGAL_CSS}</style>
      <PageHero eyebrow="Votare" title="Regulamentul votării „Creatorul anului 2026”">
        <p className="sp-meta" style={{ margin: 0 }}>18 decembrie 2026 – 1 ianuarie 2027 · Ultima actualizare: 18 decembrie 2026</p>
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
          <p>Votarea publică „Creatorul anului 2026” (denumită în continuare „Votarea”) este organizată de <strong>ADD FAME DIGITAL S.R.L.</strong>, CUI <strong>54992560</strong>, Reg. Com. <strong>J2026040984009</strong>, cu sediul în Bd. Nicolae Bălcescu, Bl. C5, Sc. B, Et. 2, Ap. 9, Municipiul Pitești, jud. Argeș, România (denumită în continuare „Organizatorul”).</p>
          <p>Votarea se desfășoară pe pagina <Link href="/vot">addfame.ro/vot</Link>, conform prezentului regulament, disponibil gratuit pe această pagină. Prin votare, votanții acceptă prevederile lui.</p>
        </Section>

        <Section title="2. Perioada">
          <p>Votarea se desfășoară în perioada <strong>18 decembrie 2026 – 1 ianuarie 2027, ora 23:59</strong> (ora României). Voturile confirmate după această oră nu se iau în calcul.</p>
        </Section>

        <Section title="3. Nominalizații">
          <p>Cei 7 nominalizați sunt creatori cu cont aprobat pe platforma AddFame, aleși de echipa Organizatorului pe baza activității lor pe platformă. Lista nominalizaților este afișată pe pagina Votării.</p>
          <p>Fiecare nominalizat primește un link personal de vot pe care îl poate distribui. Nominalizații nu pot cumpăra voturi și nu pot oferi bani, produse sau alte avantaje în schimbul voturilor.</p>
        </Section>

        <Section title="4. Cine poate vota și cum">
          <p>Poate vota orice persoană fizică cu vârsta de cel puțin 16 ani, cu sau fără cont AddFame. Votarea este gratuită și nu implică nicio achiziție.</p>
          <p>Fiecare persoană are <strong>un singur vot</strong> pe toată durata Votării. Pentru a vota, votantul alege un nominalizat, completează o adresă de e-mail Gmail, Yahoo, iCloud sau Outlook și un număr de telefon mobil din România sau din Republica Moldova, apoi confirmă votul apăsând linkul primit pe e-mail, în cel mult o oră.</p>
          <p>Votul se numără numai după confirmare. Cu aceeași adresă de e-mail (inclusiv variantele ei, de exemplu cu puncte sau cu „+” la Gmail) și cu același număr de telefon se poate vota o singură dată. Un vot confirmat nu poate fi schimbat.</p>
          <p>Procentele de vot ale nominalizaților pot fi afișate pe pagina Votării în timpul desfășurării acesteia.</p>
        </Section>

        <Section title="5. Premiile">
          <p>Se acordă premii primilor 3 nominalizați în ordinea numărului de voturi valide:</p>
          <ol>{PRIZES.map(p => <li key={p}>{p}</li>)}</ol>
          <p>Premiile se acordă nominalizaților câștigători, nu votanților. Premiile nu pot fi schimbate cu alte produse și nu se acordă contravaloarea lor în bani.</p>
        </Section>

        <Section title="6. Desemnarea câștigătorilor">
          <p>Câștigătorii sunt primii 3 nominalizați după numărul de voturi valide confirmate la încheierea Votării, după verificarea respectării prezentului regulament. La egalitate de voturi, este mai bine clasat nominalizatul care a atins numărul respectiv de voturi primul.</p>
          <p>Rezultatele sunt anunțate până la <strong>3 ianuarie 2027</strong>, pe platforma AddFame și pe rețelele sociale AddFame, iar câștigătorii sunt anunțați și prin notificare în aplicație.</p>
          <p>Câștigătorii confirmă datele de livrare în <strong>7 zile</strong> de la anunț. Premiile se livrează gratuit, prin curier, la o adresă din România sau din Republica Moldova, în cel mult 30 de zile de la confirmare.</p>
        </Section>

        <Section title="7. Voturi nevalide și descalificare">
          <p>Organizatorul poate anula voturile obținute necorespunzător, în special voturile date cu adrese de e-mail sau numere de telefon false ori ale altor persoane, voturile generate cu scripturi, roboți sau alte mijloace automate, voturile cumpărate sau obținute în schimbul unor avantaje, precum și voturile venite în număr neobișnuit de mare din aceeași rețea, atunci când tiparul indică o fraudă.</p>
          <p>Nominalizatul care organizează sau beneficiază cu bună știință de astfel de practici poate fi descalificat. Nominalizatul descalificat este informat la cerere despre motiv, la adresa de contact de mai jos.</p>
        </Section>

        <Section title="8. Taxe și impozite">
          <p>Organizatorul își asumă obligațiile fiscale care îi revin potrivit Codului fiscal pentru veniturile din premii, inclusiv calcularea, reținerea și plata impozitului atunci când valoarea unui premiu depășește pragul neimpozabil prevăzut de lege. Orice alte obligații fiscale revin câștigătorilor.</p>
        </Section>

        <Section title="9. Datele personale">
          <p><strong>Votanți.</strong> Organizatorul prelucrează adresa de e-mail, numărul de telefon, adresa IP și informațiile despre browser ale votanților, exclusiv pentru confirmarea votului, pentru verificarea faptului că fiecare persoană votează o singură dată și pentru prevenirea fraudei, pe baza interesului legitim al Organizatorului de a asigura o votare corectă și a acceptării prezentului regulament. Datele nu sunt folosite pentru marketing, nu sunt afișate public și nu sunt transmise nominalizaților. Ele se șterg cel târziu la <strong>31 martie 2027</strong>, cu excepția cazurilor în care sunt necesare pentru soluționarea unei reclamații.</p>
          <p><strong>Nominalizați.</strong> Numele, poza de profil și numărul de voturi ale nominalizaților sunt afișate pe pagina Votării, iar pentru câștigători Organizatorul prelucrează și datele de contact și de livrare, pentru acordarea premiilor și îndeplinirea obligațiilor legale.</p>
          <p>Detalii despre drepturile tale (acces, rectificare, ștergere, opoziție) și modul de exercitare găsești în <Link href="/politica-de-confidentialitate">Politica de confidențialitate</Link>.</p>
        </Section>

        <Section title="10. Dispoziții finale">
          <p>Organizatorul poate modifica regulamentul pe durata Votării, cu anunț pe această pagină; modificările se aplică de la data publicării. Votarea poate fi întreruptă sau încheiată înainte de termen numai în caz de forță majoră ori dacă continuarea nu mai este posibilă din motive independente de Organizator, cu anunț public.</p>
          <p>Eventualele reclamații se trimit la <a href="mailto:contact@addfame.ro">contact@addfame.ro</a> până la 10 ianuarie 2027. Litigiile se soluționează pe cale amiabilă, iar dacă acest lucru nu este posibil, de instanțele competente din România.</p>
        </Section>
            </div>

            <div className="lg-foot">
              <Link href="/vot" className="af-btn af-btn-ghost af-btn-sm">Mergi la votare</Link>
              <Link href="/termeni" className="af-btn af-btn-ghost af-btn-sm">Termeni și Condiții</Link>
            </div>
          </div>
        </div>
      </div>
    </SitePage>
  )
}
