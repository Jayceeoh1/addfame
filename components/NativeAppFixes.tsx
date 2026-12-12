'use client'
// Ajustări care se aplică doar în aplicațiile de telefon (iPhone prin Capacitor, Android prin TWA).
// 1. Tastatura: aplicația iPhone nu își micșorează pagina când apare tastatura, așa că
//    măsurăm cât acoperă tastatura (visualViewport) și o punem în variabila CSS --af-kb.
//    Layout-urile și paginile de mesaje scad --af-kb din înălțime, iar câmpul activ e adus în centru.
// 2. Linkurile interne cu target="_blank" (de ex. „Vezi profilul public”) se deschid în aplicație,
//    nu în Safari, unde utilizatorul nu e logat.
import { useEffect } from 'react'
import { isNativeApp } from '@/lib/native-app'

function isEditable(el: Element | null): el is HTMLElement {
  if (!el) return false
  const tag = el.tagName
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase()
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'hidden'].includes(type)
  }
  return (el as HTMLElement).isContentEditable === true
}

export default function NativeAppFixes() {
  useEffect(() => {
    if (!isNativeApp()) return
    const root = document.documentElement
    const vv = window.visualViewport
    let scrollTimer: ReturnType<typeof setTimeout> | undefined

    let wasOpen = false

    // Aducem câmpul activ în zona vizibilă doar dacă e ascuns (sub tastatură sau sus, sub bară).
    // Înainte îl centram la fiecare mișcare a ecranului și ne „certam” cu iOS: pagina tremura.
    const revealFocused = () => {
      const el = document.activeElement
      if (!isEditable(el)) return
      clearTimeout(scrollTimer)
      scrollTimer = setTimeout(() => {
        try {
          const r = el.getBoundingClientRect()
          const visibleH = vv ? vv.height : window.innerHeight
          if (r.top >= 56 && r.bottom <= visibleH - 16) return
          el.scrollIntoView({ block: 'center' })
        } catch {}
      }, 120)
    }

    // Pagini fără derulare proprie (dashboard, mesaje): iOS le poate împinge în sus când apare tastatura.
    const pageIsFixed = () => document.documentElement.scrollHeight <= window.innerHeight + 2

    const update = () => {
      if (!vv) return
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
      // Sub 80px e doar bara de sugestii sau zoom, nu tastatura.
      const open = kb > 80
      root.style.setProperty('--af-kb', open ? `${kb}px` : '0px')
      root.classList.toggle('af-kb-open', open)
      // Doar în momentul în care apare tastatura, nu la fiecare derulare (altfel pagina tremură).
      if (open && !wasOpen) {
        if (pageIsFixed() && window.scrollY !== 0) window.scrollTo(0, 0)
        revealFocused()
      }
      wasOpen = open
    }

    const onFocusIn = () => { setTimeout(revealFocused, 350) }

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null
      if (!a || !a.href || a.hasAttribute('download')) return
      let url: URL
      try { url = new URL(a.href, location.href) } catch { return }
      const host = url.hostname.replace(/^www\./, '')
      const here = location.hostname.replace(/^www\./, '')
      if (host !== here) return // linkurile externe rămân în browser
      e.preventDefault()
      location.assign(url.pathname + url.search + url.hash)
    }

    vv?.addEventListener('resize', update)
    vv?.addEventListener('scroll', update)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('click', onClick, true)
    update()
    return () => {
      vv?.removeEventListener('resize', update)
      vv?.removeEventListener('scroll', update)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('click', onClick, true)
      clearTimeout(scrollTimer)
      root.style.removeProperty('--af-kb')
      root.classList.remove('af-kb-open')
    }
  }, [])

  return null
}
