// Quiz de 1 Decembrie „Ce fel de creator român ești?”: întrebările, cele 4 tipuri și rezultatul. Funcții pure, testate în tests/quiz-1dec.test.ts.
// Rezultatul = litera aleasă de cele mai multe ori. La egalitate câștigă, dintre literele la egalitate, cea aleasă ultima.

export const QUIZ_POINTS = 25

export const QUIZ_QUESTIONS: { q: string; options: [string, string, string, string] }[] = [
  { q: 'Ai o zi complet liberă doar pentru tine. Ce faci?', options: ['Plec spontan într-un loc din România în care n-am mai fost și filmez toată experiența.', 'Mă plimb printr-un loc cu poveste și caut ceva interesant despre oamenii sau istoria lui.', 'Gătesc ceva bun, testez o rețetă nouă sau caut un restaurant despre care merită să vorbesc.', 'Îmi fac un outfit, merg într-un loc cool și profit de zi pentru câteva cadre foarte bune.'] },
  { q: 'Alegi un weekend în România. Ce variantă te atrage cel mai tare?', options: ['Brașov + munte + cazare cu priveliște.', 'Sibiu sau Sighișoara + străzi vechi + povești locale.', 'O zonă cunoscută pentru mâncare bună, pensiuni și preparate locale.', 'București sau Cluj + cafenele, evenimente, shopping și locuri noi.'] },
  { q: 'Ajungi într-un loc nou. Ce filmezi prima dată?', options: ['Priveliștea, drumul, camera de hotel și experiența în ansamblu.', 'Un detaliu care are o poveste: o clădire, un om, un obicei, ceva ce nu observă toată lumea.', 'Masa. Meniul, preparatele, cum arată, cum sunt servite și, evident, primul bite.', 'Locul cel mai aesthetic, outfit-ul și cadrele care ar putea intra direct într-un Reel.'] },
  { q: 'Primești libertate totală să promovezi un produs românesc. Ce idee îți vine prima?', options: ['Îl integrez într-un mini-vlog sau într-o experiență reală.', 'Aflu povestea din spatele produsului și construiesc contentul în jurul ei.', 'Îl testez efectiv și arăt cum îl folosesc, eventual într-o rețetă sau într-o experiență culinară.', 'Construiesc un concept foarte vizual, modern și clean în jurul produsului.'] },
  { q: 'Addfame.ro este un brand românesc creat pentru a conecta creatorii cu brandurile. Dacă ai propune o campanie Addfame de 1 Decembrie, ce ai face?', options: ['„Descoperă România” – creatori care arată locuri mai puțin cunoscute din țară.', '„Povești făcute aici” – creatori care prezintă oameni și business-uri românești cu povești interesante.', '„Gust de România” – creatori care descoperă produse, restaurante și preparate românești.', '„Made in Romania, styled today” – branduri românești prezentate într-un mod modern și actual.'] },
  { q: 'E 1 Decembrie și ai voie să postezi un singur Reel. Ce alegi?', options: ['„5 locuri din România în care m-aș întoarce oricând.”', '„Ce înseamnă pentru mine acasă.”', '„5 lucruri românești pe care le-aș pune imediat pe masă.”', 'Un Reel lifestyle/fashion modern, inspirat subtil din România, fără clișee.'] },
  { q: 'Dacă Addfame.ro ți-ar oferi mâine o campanie-surpriză, pe care ai spera să o primești?', options: ['Hotel, experiență sau destinație din România.', 'Un business românesc de familie, cu o poveste foarte bună.', 'Restaurant, produs alimentar sau brand gastronomic.', 'Beauty, fashion, lifestyle sau un brand foarte vizual.'] },
  { q: 'Ce fel de Reel salvezi TU cel mai probabil?', options: ['„Locuri incredibile din România despre care probabil nu știai.”', '„Povestea omului care a construit acest business de la zero.”', '„Am testat locul despre care vorbește toată lumea: merită sau nu?”', '„Locuri și produse românești care par scoase din Pinterest.”'] },
]

export type CreatorType = { id: 'A' | 'B' | 'C' | 'D'; name: string; text: string; traits: string; img: string; fg: string; bg: string }

export const QUIZ_TYPES: CreatorType[] = [
  { id: 'A', name: 'Românul cu dor de dus', text: 'Tu nu prea stai acasă. Dacă vezi un hotel drăguț sau un drum prin munți, deja te gândești ce Reel scoți de acolo.', traits: 'travel, locuri noi, hoteluri, experiențe și multe cadre „stai că aici e lumină bună”.', img: '/1decembrie/a.webp', fg: '#1f3fa8', bg: '#e6ecff' },
  { id: 'B', name: 'Românul care vrea toată povestea', text: 'Nu-ți ajunge să vezi că ceva e frumos. Tu vrei să știi cine l-a făcut, de unde a pornit și ce poveste are în spate.', traits: 'storytelling, oameni, tradiții, emoție și content care chiar spune ceva.', img: '/1decembrie/b.webp', fg: '#7a5600', bg: '#fff3c4' },
  { id: 'C', name: 'Românul cu poftă de content', text: 'La tine mâncarea nu se atinge până nu e filmată. Și dacă ai o zi liberă, există șanse mari să o transformi într-o rețetă, un restaurant sau un „hai să testăm asta”.', traits: 'food, restaurante, rețete, recomandări și celebra replică „nu mânca încă”.', img: '/1decembrie/c.webp', fg: '#b3162a', bg: '#fde6e8' },
  { id: 'D', name: 'Românul care face totul să arate mai scump', text: 'Poți să intri într-un loc normal și să-l filmezi de parcă ai ajuns într-un concept store din Milano.', traits: 'fashion, beauty, lifestyle, cadre curate și talentul de a găsi mereu colțul bun.', img: '/1decembrie/d.webp', fg: '#5b34c4', bg: '#efe9ff' },
]

export const QUIZ_FOOTER = 'Addfame.ro · Brand românesc, înființat în 2025. Lucrăm cu firme românești, creștem creatori români și dăm FAME lucrurilor făcute aici.'

export const typeById = (id: string | null | undefined) => QUIZ_TYPES.find(t => t.id === id) || null

/** 8 răspunsuri, fiecare 1–4 (A–D) → tipul și câte alegeri are fiecare literă. Orice altceva → null. */
export function scoreQuiz(answers: unknown): { type: CreatorType; counts: [number, number, number, number] } | null {
  if (!Array.isArray(answers) || answers.length !== QUIZ_QUESTIONS.length) return null
  if (!answers.every(a => Number.isInteger(a) && a >= 1 && a <= 4)) return null
  const a = answers as number[]
  const counts: [number, number, number, number] = [0, 0, 0, 0]
  a.forEach(x => { counts[x - 1]++ })
  const max = Math.max(...counts)
  let win = counts.indexOf(max)
  for (let k = a.length - 1; k >= 0; k--) { if (counts[a[k] - 1] === max) { win = a[k] - 1; break } }
  return { type: QUIZ_TYPES[win], counts }
}
