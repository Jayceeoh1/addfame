import { type NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient as createServiceClient } from '@supabase/supabase-js'

const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(key)
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }
  if (entry.count >= limit) return false
  entry.count++
  return true
}

let cleanupCounter = 0
function maybeCleanup() {
  if (++cleanupCounter % 1000 !== 0) return
  const now = Date.now()
  for (const [key, val] of rateLimitMap.entries()) {
    if (now > val.resetAt) rateLimitMap.delete(key)
  }
}

// Dacă Supabase răspunde greu, middleware-ul nu trebuie să blocheze tot site-ul (Vercel îl oprește cu 504).
const TIMEOUT = Symbol('timeout')
function withTimeout<T>(p: PromiseLike<T>, ms: number): Promise<T | typeof TIMEOUT> {
  return Promise.race([Promise.resolve(p), new Promise<typeof TIMEOUT>(r => setTimeout(() => r(TIMEOUT), ms))])
}

const adminCache = new Map<string, { isAdmin: boolean; cachedAt: number }>()
const ADMIN_CACHE_TTL = 5 * 60 * 1000

async function checkIsAdmin(userId: string): Promise<boolean> {
  const now = Date.now()
  const cached = adminCache.get(userId)
  if (cached && now - cached.cachedAt < ADMIN_CACHE_TTL) {
    return cached.isAdmin
  }

  try {
    const serviceClient = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const res = await withTimeout(serviceClient
      .from('admins')
      .select('is_active')
      .eq('user_id', userId)
      .single(), 5000)
    if (res === TIMEOUT) return false  // fără răspuns → fără acces admin (nu se cache-uiește)
    const { data } = res

    const isAdmin = !!(data && data.is_active !== false)
    adminCache.set(userId, { isAdmin, cachedAt: now })
    return isAdmin
  } catch {
    return false
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'

  maybeCleanup()

  // ── Rute complet publice — skip total ────────────────────────────────────
  // /contract/[token] si /api/ugc-contracts sunt publice, fara auth
  if (
    pathname.startsWith('/contract/') ||
    pathname.startsWith('/api/ugc-contracts/') ||
    pathname.startsWith('/api/contracts/') ||
    pathname.startsWith('/api/public/')
  ) {
    return NextResponse.next()
  }

  // ── Rate limiting pe API routes ──────────────────────────────────────────
  if (pathname.startsWith('/api/')) {
    if (pathname.startsWith('/api/auth') || pathname.includes('login') || pathname.includes('register')) {
      if (!rateLimit(`auth:${ip}`, 10, 60_000)) {
        return NextResponse.json({ error: 'Prea multe request-uri. Încearcă din nou în câteva minute.' }, { status: 429 })
      }
    }
    if (pathname.startsWith('/api/stripe') || pathname.startsWith('/api/badge')) {
      if (!rateLimit(`stripe:${ip}`, 20, 60_000)) {
        return NextResponse.json({ error: 'Prea multe request-uri.' }, { status: 429 })
      }
    }
    if (pathname.startsWith('/api/admin')) {
      if (!rateLimit(`admin-api:${ip}`, 60, 60_000)) {
        return NextResponse.json({ error: 'Prea multe request-uri.' }, { status: 429 })
      }
    }
    if (!rateLimit(`api:${ip}`, 100, 60_000)) {
      return NextResponse.json({ error: 'Prea multe request-uri.' }, { status: 429 })
    }
  }

  // ── Verificăm sesiunea DOAR pe rutele protejate ──────────────────────────
  const isAdminRoute = pathname.startsWith('/admin')
  const isProtected = pathname.startsWith('/brand') || pathname.startsWith('/influencer')

  if (!isAdminRoute && !isProtected) {
    return NextResponse.next({ request: { headers: request.headers } })
  }

  let response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const authRes = await withTimeout(supabase.auth.getUser(), 6000)
  if (authRes === TIMEOUT) {
    console.error('[middleware] Supabase Auth nu a răspuns în 6s:', pathname)
    // Admin: fără verificare nu dăm acces. Brand/influencer: paginile își verifică singure sesiunea,
    // iar datele sunt protejate în baza de date (RLS) — lăsăm pagina să se încarce în loc de eroarea 504.
    if (isAdminRoute) return NextResponse.redirect(new URL('/auth/login?redirect=/admin', request.url))
    return response
  }
  const { data: { user } } = authRes

  if (isAdminRoute) {
    if (!user) {
      return NextResponse.redirect(new URL('/auth/login?redirect=/admin', request.url))
    }
    const isAdmin = await checkIsAdmin(user.id)
    if (!isAdmin) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  if (isProtected && !user) {
    return NextResponse.redirect(new URL('/auth/login', request.url))
  }

  // Sesiune de lungă durată în aplicația de iPhone (WKWebView) și în Safari:
  // cookie-urile de sesiune scrise din JavaScript pot fi șterse de iOS (ITP) după ~7 zile fără deschiderea
  // aplicației, iar utilizatorul apare delogat. O dată pe zi le rescriem din server (Set-Cookie), cu aceleași
  // valori și 400 de zile valabilitate — cookie-urile setate de server nu au limita de 7 zile.
  if (user && !request.cookies.get('af_ck')) {
    const MAX_AGE = 400 * 24 * 60 * 60
    for (const c of request.cookies.getAll()) {
      if (c.name.startsWith('sb-') && c.name.includes('-auth-token') && c.value) {
        response.cookies.set(c.name, c.value, { path: '/', sameSite: 'lax', secure: true, httpOnly: false, maxAge: MAX_AGE })
      }
    }
    response.cookies.set('af_ck', '1', { path: '/', sameSite: 'lax', secure: true, httpOnly: true, maxAge: 24 * 60 * 60 })
  }

  // Crearea campaniilor nu mai cere un prag de credite (taxa se plătește la publicare).
  // Lista de influenceri se deschide doar cu o campanie activă — verificat în /api/brand/influencers.

  if (isProtected && user && pathname.startsWith('/influencer')) {
    const cacheKey = `active:${user.id}`
    const cached = rateLimitMap.get(cacheKey)
    const now = Date.now()
    const FIVE_MIN = 5 * 60_000

    if (!cached || now > cached.resetAt) {
      rateLimitMap.set(cacheKey, { count: 1, resetAt: now + FIVE_MIN })
      try {
        const serviceClient = createServiceClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!,
          { auth: { autoRefreshToken: false, persistSession: false } }
        )
        Promise.resolve(
          serviceClient
            .from('influencers')
            .update({ last_active_at: new Date().toISOString() })
            .eq('user_id', user.id)
            // scrie doar dacă ultima activitate e mai veche de 15 minute: fără scrieri (și fără trafic Realtime) la fiecare cerere
            .or(`last_active_at.is.null,last_active_at.lt.${new Date(Date.now() - 15 * 60_000).toISOString()}`)
        ).then(() => {}).catch(() => {})
      } catch {}
    }
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
