import { getAwardPage } from '@/app/actions/awards'
import VotePage from '@/components/vote/VotePage'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const r: any = await getAwardPage(slug)
  const n = r?.nominees?.find((x: any) => x.id === r?.preselect)
  const t = r?.award?.title || 'Votare'
  return {
    title: n ? `Votează-l pe ${n.name} — ${t}` : `${t} — votează pe AddFame`,
    description: n ? `${n.name} este nominalizat la ${t}. Un singur vot, confirmat pe email.` : 'Votează-l pe creatorul tău preferat.',
    openGraph: n?.avatar ? { images: [n.avatar] } : undefined,
  }
}

export default async function VotNominee({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const r: any = await getAwardPage(slug)
  if (!r?.award) return <main style={{ padding: 40, fontFamily: 'system-ui', textAlign: 'center' }}><h1>Nu este nicio votare deschisă acum.</h1><p><a href="/">Înapoi la AddFame</a></p></main>
  return <VotePage award={r.award} nominees={r.nominees} preselect={r.preselect} />
}
