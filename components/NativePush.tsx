'use client'

// Notificări push în aplicația de iPhone (Capacitor).
// Pe site și în PWA nu face nimic: acolo merge Web Push (sw.js).
//
// În aplicație, Capacitor injectează window.Capacitor în pagina addfame.ro.
// Când utilizatorul e logat: cerem permisiunea, iOS ne dă tokenul APNs,
// îl trimitem la /api/push/native. La apăsarea unei notificări deschidem link-ul ei.
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type Listener = { remove: () => Promise<void> | void }
interface PushPlugin {
  checkPermissions(): Promise<{ receive: string }>
  requestPermissions(): Promise<{ receive: string }>
  register(): Promise<void>
  addListener(event: string, cb: (x: any) => void): Promise<Listener> | Listener
}

const TOKEN_KEY = 'af_native_push_token'

function nativePush(): PushPlugin | null {
  if (typeof window === 'undefined') return null
  const cap = (window as any).Capacitor
  if (!cap?.isNativePlatform?.() || cap.getPlatform?.() !== 'ios') return null
  if (cap.isPluginAvailable && !cap.isPluginAvailable('PushNotifications')) return null
  return cap.Plugins?.PushNotifications ?? cap.registerPlugin?.('PushNotifications') ?? null
}

function safeInternal(url: unknown): string | null {
  const u = String(url || '')
  return u.startsWith('/') && !u.startsWith('//') ? u : null
}

export default function NativePush() {
  const router = useRouter()

  useEffect(() => {
    const push = nativePush()
    if (!push) return
    const supabase = createClient()
    const listeners: Listener[] = []
    let registered = false
    let cancelled = false

    const add = async (event: string, cb: (x: any) => void) => {
      const l = await push.addListener(event, cb)
      if (cancelled) { l.remove(); return }
      listeners.push(l)
    }

    const saveToken = async (token: string) => {
      try { localStorage.setItem(TOKEN_KEY, token) } catch {}
      await fetch('/api/push/native', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, platform: 'ios' }),
      }).catch(() => {})
    }

    const enable = async () => {
      if (registered) return
      registered = true
      try {
        let perm = await push.checkPermissions()
        if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await push.requestPermissions()
        if (perm.receive !== 'granted') return
        await push.register()
      } catch { registered = false }
    }

    const forget = async () => {
      registered = false
      let token: string | null = null
      try { token = localStorage.getItem(TOKEN_KEY) } catch {}
      if (!token) return
      try { localStorage.removeItem(TOKEN_KEY) } catch {}
      // Sesiunea poate fi deja închisă; dacă cererea eșuează, tokenul trece oricum
      // la următorul cont care se loghează pe telefon.
      await fetch('/api/push/native', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      }).catch(() => {})
    }

    ;(async () => {
      await add('registration', (t: { value: string }) => { if (t?.value) saveToken(t.value) })
      await add('pushNotificationActionPerformed', (a: any) => {
        const url = safeInternal(a?.notification?.data?.url)
        if (url) router.push(url)
      })
      const { data } = await supabase.auth.getSession()
      if (!cancelled && data.session) enable()
    })()

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) enable()
      if (event === 'SIGNED_OUT') forget()
    })

    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
      listeners.forEach(l => { try { l.remove() } catch {} })
    }
  }, [router])

  return null
}
