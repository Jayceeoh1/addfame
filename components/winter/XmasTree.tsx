// Bradul de Crăciun din evenimentul „Scutură bradul” (desenul AddFame), cu steaua care strălucește și clătinatul la scuturare.
export default function XmasTree({ size = 240, shaking = false }: { size?: number; shaking?: boolean }) {
  const h = Math.round(size * 1.45) // imaginea are raportul ~ 0,69 (lățime / înălțime)
  return (
    <span className={`xt ${shaking ? 'shake' : ''}`} style={{ width: size, height: h }} aria-hidden="true">
      <style>{`
        .xt { position: relative; display: inline-block; flex: none; transform-origin: 50% 98%; }
        .xt.shake { animation: xt-shake .9s cubic-bezier(.36,.07,.19,.97) both; }
        @keyframes xt-shake { 10%,90% { transform: rotate(-2deg) } 20%,80% { transform: rotate(4deg) } 30%,50%,70% { transform: rotate(-7deg) } 40%,60% { transform: rotate(7deg) } }
        .xt img { width: 100%; height: 100%; object-fit: contain; display: block; filter: drop-shadow(0 14px 22px rgba(0,0,0,.35)); user-select: none; pointer-events: none; }
        .xt-glow { position: absolute; left: 50%; top: 0; width: 46%; aspect-ratio: 1; transform: translate(-50%, -18%); border-radius: 50%;
          background: radial-gradient(circle, rgba(255,225,120,.55) 0%, rgba(255,215,94,0) 65%); animation: xt-glow 2.4s ease-in-out infinite; pointer-events: none; }
        @keyframes xt-glow { 0%,100% { opacity: .45; transform: translate(-50%,-18%) scale(.9) } 50% { opacity: 1; transform: translate(-50%,-18%) scale(1.1) } }
        @media (prefers-reduced-motion: reduce) { .xt.shake, .xt-glow { animation: none } }
      `}</style>
      <i className="xt-glow" />
      <img src="/scutura-bradul/brad.webp" alt="" draggable={false} />
    </span>
  )
}
