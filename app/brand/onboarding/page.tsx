'use client'
// Pagina veche de onboarding pentru branduri (era o copie în engleză a Setărilor și nu se termina niciodată).
// Acum doar marchează onboarding-ul ca făcut și duce brandul pe Acasă, unde „De făcut acum” arată ce mai are de completat.
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function BrandOnboardingPage() {
  const router = useRouter()
  useEffect(() => {
    const sb = createClient()
    sb.auth.getUser().then(async ({ data: { user } }) => {
      if (user) {
        try { await sb.from('brands').update({ onboarding_done: true }).eq('user_id', user.id) } catch { /* nu blocăm brandul */ }
      }
      router.replace('/brand/dashboard')
    })
  }, [router])
  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b6890', fontWeight: 600 }}>
      Se încarcă…
    </div>
  )
}
