// Original pixel-art avatars, rendered to public/art/avatars/*.png by `npm run art`.
// Pixel-art avatars drawn from 12×12 character maps.
// Legend: o outline/eye ink · e eye · w white · p pink · b base · d dark · l light · . transparent

interface AvatarDef {
  label: string
  bg: string
  colors: Record<string, string>
  rows: string[]
}

const INK = '#2b2340'

export const AVATARS: Record<string, AvatarDef> = {
  cat: {
    label: 'Cat',
    bg: '#ece5ff',
    colors: { b: '#c7b3ff', d: '#8a6ff0', p: '#ff8fb1' },
    rows: [
      '..o......o..',
      '.obo....obo.',
      '.obboooobbo.',
      'obbbbbbbbbbo',
      'obbbbbbbbbbo',
      'obbebbbbebbo',
      'obbebbbbebbo',
      'obpbbddbbpbo',
      'obbbbbbbbbbo',
      '.obbbbbbbbo.',
      '..oobbbboo..',
      '....oooo....',
    ],
  },
  frog: {
    label: 'Frog',
    bg: '#e2f8d4',
    colors: { b: '#7ed957', l: '#d5f5b8', p: '#ff8fb1' },
    rows: [
      '............',
      '..ooo..ooo..',
      '.owewoowewo.',
      '.owwwbbwwwo.',
      'obbbbbbbbbbo',
      'obbbbbbbbbbo',
      'obpbbbbbbpbo',
      'obboooooobbo',
      'obbbbbbbbbbo',
      '.obbllllbbo.',
      '..oobbbboo..',
      '....oooo....',
    ],
  },
  fox: {
    label: 'Fox',
    bg: '#ffe6d2',
    colors: { b: '#ff9a52', d: INK },
    rows: [
      '.o........o.',
      'obo......obo',
      'obbo....obbo',
      'obbboooobbbo',
      'obbbbbbbbbbo',
      'obebbbbbbebo',
      'owwbbbbbbwwo',
      'owwwbbbbwwwo',
      '.owwwddwwwo.',
      '..owwwwwwo..',
      '...oowwoo...',
      '.....oo.....',
    ],
  },
  bunny: {
    label: 'Bunny',
    bg: '#ffe3ee',
    colors: { b: '#fff6ec', p: '#ff9fbf', d: '#ff7aa5' },
    rows: [
      '..oo....oo..',
      '.opbo..obpo.',
      '.opbo..obpo.',
      '.obbo..obbo.',
      '.obbboobbbo.',
      'obbbbbbbbbbo',
      'obbebbbbebbo',
      'obpbbddbbpbo',
      'obbbbbbbbbbo',
      '.obbbbbbbbo.',
      '..oobbbboo..',
      '....oooo....',
    ],
  },
  bear: {
    label: 'Bear',
    bg: '#f6e6d6',
    colors: { b: '#c08a5e', d: '#7a4b2a', l: '#f3d6b4' },
    rows: [
      '............',
      '.ooo....ooo.',
      'obdbo..obdbo',
      'obbboooobbbo',
      'obbbbbbbbbbo',
      'obbebbbbebbo',
      'obbbbbbbbbbo',
      'obbbllllbbbo',
      'obbllddllbbo',
      '.obbllllbbo.',
      '..oobbbboo..',
      '....oooo....',
    ],
  },
  ghost: {
    label: 'Ghost',
    bg: '#dff1ff',
    colors: { p: '#ff9fbf' },
    rows: [
      '....oooo....',
      '..oowwwwoo..',
      '.owwwwwwwwo.',
      'owwwwwwwwwwo',
      'owwewwwwewwo',
      'owwewwwwewwo',
      'owpwwwwwwpwo',
      'owwwwoowwwwo',
      'owwwwwwwwwwo',
      'owwwwwwwwwwo',
      'owwoowwoowwo',
      '.oo..oo..oo.',
    ],
  },
}

/** One avatar as a 16×16 SVG: rounded background square plus the 12×12 character. */
export function AvatarSvg({ avatar }: { avatar: string }) {
  const def = AVATARS[avatar]
  const palette: Record<string, string> = { o: INK, e: INK, w: '#ffffff', p: '#ff8fb1', ...def.colors }
  const rects: React.ReactNode[] = []
  def.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x]
      if (c === '.') continue
      rects.push(<rect key={`${x}-${y}`} x={x + 2} y={y + 2.5} width={1.02} height={1.02} fill={palette[c] ?? INK} shapeRendering="crispEdges" />)
    }
  })
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
      <rect width="16" height="16" rx="4" fill={def.bg} />
      {rects}
    </svg>
  )
}
