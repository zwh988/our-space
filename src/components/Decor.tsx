/** Small reusable scrapbook decorations. Purely decorative: hidden from assistive tech. */

export function Tape({ color = 'var(--tape)', rotate = -4, className = '' }: { color?: string; rotate?: number; className?: string }) {
  return <span className={`tape ${className}`} style={{ background: color, transform: `rotate(${rotate}deg)` }} aria-hidden />
}

export function Sparkle({ size = 18, color = 'var(--sun)', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg className={`decor ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 1.5 14.3 9.7 22.5 12 14.3 14.3 12 22.5 9.7 14.3 1.5 12 9.7 9.7Z" fill={color} stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export function Heart({ size = 18, color = 'var(--pink)', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg className={`decor ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 21s-8.5-5.2-8.5-11.2A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 3.2C20.5 15.8 12 21 12 21Z" fill={color} stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export function PixelStar({ size = 16, color = 'var(--sun)', className = '' }: { size?: number; color?: string; className?: string }) {
  const px = ['..o..', '.ooo.', 'ooooo', '.ooo.', '.o.o.']
  return (
    <svg className={`decor ${className}`} width={size} height={size} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden>
      {px.flatMap((r, y) => [...r].map((c, x) => (c === 'o' ? <rect key={`${x}${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null)))}
    </svg>
  )
}
