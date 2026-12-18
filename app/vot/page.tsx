import { getAwardPage } from '@/app/actions/awards'
import VotePage from '@/components/vote/VotePage'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  const r: any = await getAwardPage()
  const t = r?.award?.title || 'Votare'
  return { title: `${t} — votează pe AddFame`, description: 'Votează-l pe creatorul tău preferat. Un singur vot, confirmat pe email.' }
}

export default async function VotIndex() {
  const r: any = await getAwardPage()
  if (!r?.award) return <main style={{ padding: 40, fontFamily: 'system-ui', textAlign: 'center' }}><h1>Nu este nicio votare deschisă acum.</h1><p><a href="/">Înapoi la AddFame</a></p></main>
  return <VotePage award={r.award} nominees={r.nominees} preselect={null} />
}
