// „Asistentul tău virtual” (Academie): Claude se uită la cadrele unui clip și dă feedback realist.
// Doar pentru Academy Members. 15 analize pe lună; o analiză se consumă doar dacă a reușit.
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, unauthorized } from '@/lib/api-auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { limitRequest, LIMITS } from '@/lib/rate-limit'
import { isAcademyMember } from '@/lib/academy-member'
import {
  ASSISTANT_MONTHLY_CREDITS, ASSISTANT_MAX_FRAMES, ASSISTANT_MIN_FRAMES, GOALS, PLATFORMS,
  monthStartISO, isFrame, cleanResult,
} from '@/lib/academy-assistant'

export const maxDuration = 60

async function me() {
  const user = await getSessionUser()
  if (!user) return null
  const admin = createAdminClient()
  const { data: inf } = await admin.from('influencers')
    .select('id, name, is_verified, badge_expires_at, academy_free_until')
    .eq('user_id', user.id).maybeSingle()
  return inf ? { admin, inf } : null
}

async function used(admin: any, infId: string) {
  const { count, error } = await admin.from('academy_ai_feedback')
    .select('id', { count: 'exact', head: true })
    .eq('influencer_id', infId).gte('created_at', monthStartISO())
  if (error) return { error: /academy_ai_feedback/.test(error.message) ? 'Asistentul nu e pornit încă (rulează SQL 83).' : 'Nu am putut citi creditele.' }
  return { used: count || 0 }
}

export async function GET() {
  const ctx = await me()
  if (!ctx) return unauthorized()
  const member = isAcademyMember(ctx.inf)
  if (!member) return NextResponse.json({ member: false, limit: ASSISTANT_MONTHLY_CREDITS })
  const u = await used(ctx.admin, ctx.inf.id)
  if ('error' in u) return NextResponse.json({ member: true, error: u.error, limit: ASSISTANT_MONTHLY_CREDITS })
  const { data: history } = await ctx.admin.from('academy_ai_feedback')
    .select('id, created_at, goal, platform, score, result, thumb')
    .eq('influencer_id', ctx.inf.id).order('created_at', { ascending: false }).limit(20)
  return NextResponse.json({
    member: true, limit: ASSISTANT_MONTHLY_CREDITS, used: u.used,
    left: Math.max(0, ASSISTANT_MONTHLY_CREDITS - u.used), name: ctx.inf.name || '', history: history || [],
  })
}

const SYSTEM = `Ești „Asistentul virtual” din AddFame Academy: un mentor de content marketing și producție UGC pentru creatori de conținut din România.
Primești cadre extrase dintr-un clip vertical (cu secunda la care apar), scopul clipului și, uneori, textul spus în clip.
Dai feedback realist, cald și concret, ca un mentor bun: spui ce merge, ce nu merge și exact ce să schimbe la următorul clip. Nu lingușești și nu ești dur.
Te bazezi DOAR pe ce vezi în cadre și pe ce ți-a scris creatoarea. Nu ai sunetul: dacă nu ai textul vorbit, nu inventa ce se spune și nu judeca vocea sau muzica.
Nu inventa statistici, vizualizări sau rezultate. Nu comenta aspectul fizic al persoanei; te referi doar la cadru, lumină, ritm, produs, text, mesaj.
Criterii (din Lecția 2): hook-ul din primele 3 secunde (verbal, vizual, text pe ecran); produsul apare devreme și clar, cu eticheta vizibilă; beneficii, nu doar caracteristici; lumină, fundal curat, stabilitate, cadre variate (wide, mediu, close-up, detaliu, POV); text pe ecran și subtitrări lizibile, poziționate în zona sigură; un singur CTA clar, potrivit scopului; dacă e colaborare, marcarea transparentă (Publicitate / Parteneriat plătit).
Scrii în română corectă, cu diacritice, la persoana a II-a („tu”), propoziții scurte.
Răspunzi DOAR cu un obiect JSON valid, fără alt text, exact în forma:
{"nota": 1-10, "verdict": "o propoziție de rezumat", "hook": {"nota": 1-10, "ce_merge": "…", "de_imbunatatit": "…"}, "sectiuni": [{"titlu": "Produsul", "stare": "bine|atentie|problema", "comentariu": "…"}, {"titlu": "Lumină și imagine", …}, {"titlu": "Cadre și ritm", …}, {"titlu": "Text și subtitrări", …}, {"titlu": "Mesaj și CTA", …}], "top3": ["cea mai importantă schimbare", "a doua", "a treia"], "hook_alternative": ["un hook mai bun", "încă unul"], "lauda": "ce ai făcut cel mai bine"}`

export async function POST(req: NextRequest) {
  { const limited = await limitRequest(req, 'academy-assistant', LIMITS.ai); if (limited) return limited }
  try {
    const ctx = await me()
    if (!ctx) return unauthorized()
    if (!isAcademyMember(ctx.inf)) return NextResponse.json({ error: 'Asistentul virtual e doar pentru Academy Members.' }, { status: 403 })

    const KEY = process.env.ANTHROPIC_API_KEY
    if (!KEY) return NextResponse.json({ error: 'Asistentul nu e configurat.' }, { status: 500 })

    const body = await req.json().catch(() => null)
    const frames: any[] = Array.isArray(body?.frames) ? body.frames : []
    const times: number[] = Array.isArray(body?.times) ? body.times.map((t: any) => Math.max(0, Number(t) || 0)) : []
    if (frames.length < ASSISTANT_MIN_FRAMES || frames.length > ASSISTANT_MAX_FRAMES || !frames.every(isFrame))
      return NextResponse.json({ error: 'Nu am primit cadrele clipului. Alege clipul din nou.' }, { status: 400 })
    const goal = GOALS[body?.goal] ? body.goal : 'collab'
    const platform = PLATFORMS[body?.platform] ? body.platform : 'reels'
    const duration = Math.max(0, Math.min(600, Number(body?.duration) || 0))
    const script = String(body?.script || '').trim().slice(0, 3000)
    const about = String(body?.about || '').trim().slice(0, 1000)
    const thumb = typeof body?.thumb === 'string' && body.thumb.startsWith('data:image/jpeg;base64,') && body.thumb.length < 40_000 ? body.thumb : null

    const u = await used(ctx.admin, ctx.inf.id)
    if ('error' in u) return NextResponse.json({ error: u.error }, { status: 500 })
    if (u.used >= ASSISTANT_MONTHLY_CREDITS)
      return NextResponse.json({ error: `Ai folosit toate cele ${ASSISTANT_MONTHLY_CREDITS} analize din luna asta. Se reînnoiesc pe 1 ale lunii.` }, { status: 429 })

    const content: any[] = [{
      type: 'text',
      text: `Scopul clipului: ${GOALS[goal]}. Platformă: ${PLATFORMS[platform]}.${duration ? ` Durată: ${Math.round(duration)} secunde.` : ''}
${about ? `Despre produs / brief: ${about}\n` : ''}${script ? `Textul spus în clip (scris de creatoare): ${script}\n` : 'Nu am textul vorbit din clip.\n'}Urmează ${frames.length} cadre, în ordine.`,
    }]
    frames.forEach((f, k) => {
      content.push({ type: 'text', text: `Cadrul ${k + 1}${times[k] !== undefined ? ` · secunda ${times[k].toFixed(1)}` : ''}` })
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f.slice(23) } })
    })

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1800, system: SYSTEM, messages: [{ role: 'user', content }] }),
    })
    if (!r.ok) {
      console.error('[academy-assistant] AI', r.status, (await r.text()).slice(0, 300))
      return NextResponse.json({ error: 'Asistentul nu a putut analiza clipul acum. Nu ți-am consumat niciun credit, încearcă din nou.' }, { status: 502 })
    }
    const j = await r.json()
    const text = (j?.content || []).filter((c: any) => c?.type === 'text').map((c: any) => c.text).join('')
    const result = cleanResult(text)
    if (!result) return NextResponse.json({ error: 'Asistentul a răspuns ciudat. Nu ți-am consumat niciun credit, încearcă din nou.' }, { status: 502 })

    const { data: row, error } = await ctx.admin.from('academy_ai_feedback').insert({
      influencer_id: ctx.inf.id, goal, platform, script: script || null, score: result.nota, result, thumb,
    }).select('id, created_at, goal, platform, score, result, thumb').single()
    if (error) console.error('[academy-assistant] save', error.message)

    return NextResponse.json({ success: true, result, item: row || null, left: Math.max(0, ASSISTANT_MONTHLY_CREDITS - u.used - 1) })
  } catch (e: any) {
    console.error('[academy-assistant]', e?.message)
    return NextResponse.json({ error: 'Eroare neașteptată. Încearcă din nou.' }, { status: 500 })
  }
}
