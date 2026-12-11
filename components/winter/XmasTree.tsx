// Bradul de Crăciun desenat (SVG original): trei etaje, zăpadă, globuri și luminițe care sclipesc, steaua din vârf.
export default function XmasTree({ size = 240, shaking = false }: { size?: number; shaking?: boolean }) {
  const balls = [
    { x: 118, y: 92, c: '#e23b4a' }, { x: 86, y: 122, c: '#f5c542' }, { x: 150, y: 128, c: '#4aa3ff' },
    { x: 104, y: 160, c: '#b06cff' }, { x: 70, y: 186, c: '#e23b4a' }, { x: 140, y: 176, c: '#f5c542' },
    { x: 172, y: 204, c: '#e23b4a' }, { x: 118, y: 214, c: '#4aa3ff' }, { x: 56, y: 222, c: '#f5c542' },
  ]
  const lights = [[96, 104], [136, 110], [74, 150], [124, 146], [162, 158], [90, 196], [150, 230], [64, 240], [186, 236], [112, 236]]
  return (
    <svg className={`xt ${shaking ? 'shake' : ''}`} width={size} height={size * 1.18} viewBox="0 0 240 284" aria-hidden="true">
      <style>{`
        .xt { overflow: visible; transform-origin: 50% 96%; }
        .xt.shake { animation: xt-shake .9s cubic-bezier(.36,.07,.19,.97) both; }
        @keyframes xt-shake { 10%,90% { transform: rotate(-2deg) } 20%,80% { transform: rotate(4deg) } 30%,50%,70% { transform: rotate(-7deg) } 40%,60% { transform: rotate(7deg) } }
        .xt-l { animation: xt-tw 1.6s ease-in-out infinite; }
        .xt-l:nth-child(2n) { animation-delay: .5s } .xt-l:nth-child(3n) { animation-delay: 1s }
        @keyframes xt-tw { 0%,100% { opacity: .35 } 50% { opacity: 1 } }
        .xt-star { transform-origin: 120px 30px; animation: xt-glow 2.4s ease-in-out infinite; }
        @keyframes xt-glow { 0%,100% { filter: drop-shadow(0 0 4px #ffd75e) } 50% { filter: drop-shadow(0 0 14px #ffd75e) } }
        @media (prefers-reduced-motion: reduce) { .xt.shake, .xt-l, .xt-star { animation: none } }
      `}</style>
      <defs>
        <linearGradient id="xt-g" x1="0" x2="1"><stop offset="0" stopColor="#1f7a4d" /><stop offset="1" stopColor="#0f5133" /></linearGradient>
        <radialGradient id="xt-b" cx=".35" cy=".35" r=".7"><stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset=".25" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="120" cy="274" rx="92" ry="10" fill="#000" opacity=".12" />
      <rect x="106" y="244" width="28" height="30" rx="4" fill="#7a4a2a" />
      <path d="M120 150 L210 256 Q120 270 30 256 Z" fill="url(#xt-g)" />
      <path d="M30 256 Q120 270 210 256 L200 244 Q120 258 40 244 Z" fill="#fff" opacity=".9" />
      <path d="M120 92 L190 190 Q120 204 50 190 Z" fill="url(#xt-g)" />
      <path d="M50 190 Q120 204 190 190 L181 179 Q120 192 59 179 Z" fill="#fff" opacity=".9" />
      <path d="M120 36 L166 122 Q120 134 74 122 Z" fill="url(#xt-g)" />
      <path d="M74 122 Q120 134 166 122 L159 112 Q120 123 81 112 Z" fill="#fff" opacity=".9" />
      <g>{lights.map(([x, y], k) => <circle key={k} className="xt-l" cx={x} cy={y} r="3.2" fill={['#ffe58a', '#ff9ec7', '#9fe7ff'][k % 3]} />)}</g>
      {balls.map((b, k) => (
        <g key={k}><circle cx={b.x} cy={b.y} r="8.5" fill={b.c} /><circle cx={b.x} cy={b.y} r="8.5" fill="url(#xt-b)" /><rect x={b.x - 2.5} y={b.y - 11} width="5" height="3.5" rx="1" fill="#d6b45a" /></g>
      ))}
      <path className="xt-star" d="M120 10 l6.5 13.5 14.8 2.1-10.7 10.4 2.5 14.7L120 43.8l-13.1 6.9 2.5-14.7-10.7-10.4 14.8-2.1z" fill="#ffd75e" stroke="#e6a817" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
