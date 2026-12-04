// Original scrapbook decorations, rendered to public/art/decor/*.png by `npm run art`.
// Literal colours (not CSS variables), since the PNG renderer has no stylesheet.
const INK = '#2a2a2e'

export function SparkleSvg({ color }: { color: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path d="M12 1.5 14.3 9.7 22.5 12 14.3 14.3 12 22.5 9.7 14.3 1.5 12 9.7 9.7Z" fill={color} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export function HeartSvg({ color }: { color: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <path d="M12 21s-8.5-5.2-8.5-11.2A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 3.2C20.5 15.8 12 21 12 21Z" fill={color} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

export function PixelStarSvg({ color }: { color: string }) {
  const px = ['..o..', '.ooo.', 'ooooo', '.ooo.', '.o.o.']
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5 5" shapeRendering="crispEdges">
      {px.flatMap((r, y) => [...r].map((c, x) => (c === 'o' ? <rect key={`${x}${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null)))}
    </svg>
  )
}

/** Washi tape: a translucent strip with dotted, torn-looking ends (96×26 at 1×). */
export function TapeSvg({ color, opacity }: { color: string; opacity: number }) {
  const dots = (x: number) => Array.from({ length: 6 }, (_, i) => <rect key={`${x}-${i}`} x={x} y={1 + i * 4.2} width={3} height={2.4} fill="#fff" opacity={0.6} />)
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 26">
      <rect x="0" y="0" width="96" height="26" fill={color} opacity={opacity} />
      {dots(0)}
      {dots(93)}
    </svg>
  )
}
