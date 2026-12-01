// Cardul de Instagram Story (1080×1920) pentru rezultatul quiz-ului de 1 Decembrie, desenat în browser.
// Fundal bleumarin, bandă tricoloră, ilustrația tipului, poza creatorului și addfame.ro.

import type { CreatorType } from '@/lib/quiz-1dec'

const W = 1080, H = 1920
const NAVY = '#10224f', BLUE = '#1f3fa8', YELLOW = '#f5c400', RED = '#d0202f'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath()
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(/\s+/); const lines: string[] = []; let line = ''
  for (const w of words) {
    const t = line ? line + ' ' + w : w
    if (ctx.measureText(t).width > max && line) { lines.push(line); line = w } else line = t
  }
  if (line) lines.push(line)
  return lines
}

export async function makeStoryImage(opts: { type: CreatorType; handle: string; avatar?: string | null; fontDisplay?: string; fontBody?: string }): Promise<Blob> {
  const disp = (opts.fontDisplay || '').trim() || 'system-ui, sans-serif'
  const body = (opts.fontBody || '').trim() || 'system-ui, sans-serif'
  try { await Promise.all([document.fonts.load(`800 100px ${disp}`), document.fonts.load(`700 40px ${body}`)]); await document.fonts.ready } catch { /* fonturile de rezervă merg și ele */ }
  const [art, logo, photo] = await Promise.all([loadImage(opts.type.img), loadImage('/logo.png').catch(() => null), opts.avatar ? loadImage(opts.avatar).catch(() => null) : Promise.resolve(null)])

  const c = document.createElement('canvas'); c.width = W; c.height = H
  const ctx = c.getContext('2d')!

  // fundal bleumarin + bandă tricoloră sus
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, 900, 40, W / 2, 900, 700)
  glow.addColorStop(0, 'rgba(31,63,168,.55)'); glow.addColorStop(1, 'rgba(31,63,168,0)')
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H)
  ;[BLUE, YELLOW, RED].forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(i * W / 3, 0, W / 3 + 1, 30) })

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'

  // logo AddFame + addfame.ro
  ctx.font = `800 60px ${disp}`
  const wA = ctx.measureText('Add').width, wF = ctx.measureText('Fame').width
  const logoS = logo ? 88 : 0, gap = logo ? 18 : 0
  let x = (W - (logoS + gap + wA + wF)) / 2
  if (logo) ctx.drawImage(logo, x, 96, logoS, logoS)
  x += logoS + gap
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'; ctx.fillText('Add', x, 162)
  ctx.fillStyle = YELLOW; ctx.fillText('Fame', x + wA, 162)
  ctx.textAlign = 'center'

  // eticheta
  ctx.font = `800 34px ${body}`; ctx.fillStyle = YELLOW
  ctx.fillText('LA MULȚI ANI, ROMÂNIA! · 1 DECEMBRIE', W / 2, 262)
  ctx.font = `600 40px ${body}`; ctx.fillStyle = '#c9d3f0'
  ctx.fillText('Ce fel de creator român ești?', W / 2, 322)

  // ilustrația, pe un cartonaș în culoarea tipului
  const boxW = 900, boxH = 822, boxX = (W - boxW) / 2, boxY = 372
  ctx.save(); roundRect(ctx, boxX, boxY, boxW, boxH, 64); ctx.clip()
  const bg = ctx.createRadialGradient(W / 2, boxY + boxH * 0.6, 40, W / 2, boxY + boxH * 0.6, boxW * 0.7)
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, opts.type.bg)
  ctx.fillStyle = bg; ctx.fillRect(boxX, boxY, boxW, boxH)
  const artW = boxW, artH = art.height * (artW / art.width)
  ctx.drawImage(art, boxX, boxY + boxH - artH, artW, artH)
  ctx.restore()

  // poza creatorului, în colțul cartonașului
  if (photo) {
    const r = 92, cx = boxX + boxW - 70, cy = boxY + 70
    ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2); ctx.fillStyle = NAVY; ctx.fill()
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip()
    const sz = Math.min(photo.width, photo.height)
    ctx.drawImage(photo, (photo.width - sz) / 2, (photo.height - sz) / 2, sz, sz, cx - r, cy - r, r * 2, r * 2)
    ctx.restore()
  }

  // „@nume e…” + numele tipului + descrierea
  let y = boxY + boxH + 84
  ctx.font = `700 40px ${body}`; ctx.fillStyle = '#c9d3f0'
  ctx.fillText(`${(opts.handle || 'Eu').slice(0, 40)} e`, W / 2, y)
  ctx.fillStyle = '#ffffff'
  let fs = 84, nameLines: string[] = []
  for (; fs >= 56; fs -= 4) { ctx.font = `800 ${fs}px ${disp}`; nameLines = wrap(ctx, opts.type.name, 960); if (nameLines.length <= 2) break }
  const lh = Math.round(fs * 1.07)
  y += 96
  nameLines.forEach((l, i) => ctx.fillText(l, W / 2, y + i * lh))
  y += (nameLines.length - 1) * lh + 74
  ctx.font = `500 38px ${body}`; ctx.fillStyle = '#dfe5f7'
  const room = Math.max(1, Math.floor((H - 250 - y) / 52) + 1)
  wrap(ctx, opts.type.text, 900).slice(0, Math.min(4, room)).forEach((l, i) => ctx.fillText(l, W / 2, y + i * 52))

  // îndemn final
  ctx.font = `800 42px ${body}`
  const cta = 'Tu ce creator ești? Joacă pe addfame.ro'
  const cw = Math.min(W - 80, ctx.measureText(cta).width + 88)
  roundRect(ctx, (W - cw) / 2, H - 200, cw, 100, 28)
  ctx.fillStyle = '#ffffff'; ctx.fill()
  ctx.fillStyle = NAVY; ctx.fillText(cta, W / 2, H - 135)
  ctx.font = `600 30px ${body}`; ctx.fillStyle = '#c9d3f0'
  ctx.fillText('@addfame.ro', W / 2, H - 50)

  return await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Nu am putut crea imaginea'))), 'image/png'))
}

/** Pe telefon deschide meniul de distribuire (Instagram → Story); altfel descarcă imaginea. */
export async function shareOrDownload(blob: Blob, filename: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], filename, { type: 'image/png' })
  const nav: any = typeof navigator !== 'undefined' ? navigator : null
  if (nav?.canShare && nav.canShare({ files: [file] })) {
    try { await nav.share({ files: [file], title: 'Ce fel de creator român ești? · AddFame' }); return 'shared' }
    catch (e: any) { if (e?.name === 'AbortError') return 'cancelled' }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
  return 'downloaded'
}
