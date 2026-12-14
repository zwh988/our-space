// Original vector drawings, rendered to public/art/illustrations/*.png by `npm run art`.
// The app itself shows the PNGs; edit these only to regenerate the defaults.
// Sticker-style illustrations: flat fills, thick ink outline, consistent 160×120 canvas.
const INK = '#2a2a2e'
const S = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" role="img" aria-label={label}>
      <ellipse cx="80" cy="110" rx="48" ry="6" fill={INK} opacity=".08" />
      {children}
    </svg>
  )
}

const spark = (x: number, y: number, r = 6, fill = '#d6b874') => (
  <path
    d={`M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3}Z`}
    fill={fill}
    {...S}
    strokeWidth={2}
  />
)

/** Empty watchlist: an empty popcorn bucket. */
export function PopcornArt() {
  return (
    <Frame label="An empty popcorn bucket">
      <defs>
        <clipPath id="bucket">
          <path d="M50 42h60l-10 64H60Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#bucket)">
        <rect x="40" y="40" width="80" height="70" fill="#fff" />
        {[52, 72, 92].map((x) => (
          <rect key={x} x={x} y="40" width="10" height="70" fill="#c9908f" />
        ))}
      </g>
      <path d="M50 42h60l-10 64H60Z" fill="none" {...S} />
      <ellipse cx="80" cy="42" rx="30" ry="6" fill="#f0e6cf" {...S} />
      <circle cx="104" cy="22" r="6" fill="#f7f2e6" {...S} strokeWidth={2.5} />
      <circle cx="58" cy="28" r="5" fill="#f7f2e6" {...S} strokeWidth={2.5} />
      {spark(128, 30)}
      {spark(34, 60, 5, '#6f6d78')}
    </Frame>
  )
}

/** Empty watched history: a ticket stub. */
export function TicketArt() {
  return (
    <Frame label="A cinema ticket">
      <g transform="rotate(-8 80 62)">
        <path
          d="M32 38h96v14a8 8 0 0 0 0 16v14H32V68a8 8 0 0 0 0-16Z"
          fill="#d6b874"
          {...S}
        />
        <path d="M104 40v40" stroke={INK} strokeWidth="2.5" strokeDasharray="4 5" />
        <text x="68" y="66" textAnchor="middle" fontFamily="'Pixelify Sans', monospace" fontSize="15" fill={INK}>
          ADMIT 2
        </text>
        <path d="M116 54l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6Z" fill="#c9908f" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      </g>
      {spark(36, 24)}
      {spark(132, 96, 5, '#86a897')}
    </Frame>
  )
}

/** No search results: magnifier over a film strip. */
export function SearchArt() {
  return (
    <Frame label="A magnifying glass">
      <rect x="22" y="58" width="92" height="30" rx="4" fill="#8fa5ba" {...S} transform="rotate(-6 68 73)" />
      {[30, 46, 62, 78, 94].map((x) => (
        <rect key={x} x={x} y="62" width="8" height="5" rx="1" fill="#fff" transform="rotate(-6 68 73)" />
      ))}
      <path d="M108 78l22 22" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M108 78l22 22" stroke="#6f6d78" strokeWidth="4" strokeLinecap="round" />
      <circle cx="94" cy="62" r="24" fill="#eef1f4" fillOpacity=".85" {...S} />
      <text x="94" y="71" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="26" fill="#6f6d78">
        ?
      </text>
      {spark(130, 28)}
    </Frame>
  )
}

/** Random picker: two dice. */
export function DiceArt() {
  const pips = (pts: [number, number][]) => pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.6" fill={INK} />)
  return (
    <Frame label="Two dice">
      <g transform="rotate(-12 60 66)">
        <rect x="36" y="42" width="46" height="46" rx="10" fill="#fff" {...S} />
        {pips([[48, 54], [59, 65], [70, 76]])}
      </g>
      <g transform="rotate(10 104 62)">
        <rect x="82" y="36" width="46" height="46" rx="10" fill="#c9908f" {...S} />
        {pips([[94, 48], [116, 48], [94, 70], [116, 70], [105, 59]])}
      </g>
      {spark(30, 30)}
      {spark(138, 98, 5, '#86a897')}
    </Frame>
  )
}

/** Offline / error: a cloud with an unplugged cable. */
export function CloudArt({ label = 'A sleepy cloud' }: { label?: string }) {
  return (
    <Frame label={label}>
      <path d="M44 80a18 18 0 0 1 4-35 24 24 0 0 1 45-6 20 20 0 0 1 23 20 15 15 0 0 1-3 30H48a9 9 0 0 1-4-9Z" fill="#fff" {...S} />
      <path d="M66 62q4-4 8 0M88 62q4-4 8 0" fill="none" {...S} strokeWidth={2.5} />
      <path d="M80 89v8q0 8-10 8H50" fill="none" {...S} />
      <rect x="40" y="99" width="12" height="12" rx="2" fill="#d6b874" {...S} strokeWidth={2.5} />
      <path d="M118 96h12M124 90v12" stroke="#c9908f" strokeWidth="3" strokeLinecap="round" transform="rotate(45 124 96)" />
    </Frame>
  )
}

/** Movies header: clapperboard. */
export function ClapperArt() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" aria-hidden>
      <rect x="18" y="40" width="84" height="50" rx="6" fill="#2a2a2e" />
      <rect x="24" y="52" width="72" height="4" rx="2" fill="#f5f4f1" opacity=".5" />
      <rect x="24" y="64" width="50" height="4" rx="2" fill="#f5f4f1" opacity=".5" />
      <g transform="rotate(-14 18 36)">
        <rect x="18" y="24" width="84" height="14" rx="3" fill="#fff" stroke={INK} strokeWidth="3" />
        {[26, 46, 66, 86].map((x) => (
          <path key={x} d={`M${x} 24l10 14h-8l-10-14Z`} fill={INK} />
        ))}
      </g>
      {spark(104, 20, 7)}
      {spark(10, 70, 5, '#c9908f')}
    </svg>
  )
}

/** Food places: a steaming noodle bowl with chopsticks. */
export function BowlArt({ label = 'A noodle bowl' }: { label?: string }) {
  return (
    <Frame label={label}>
      <path d="M58 30 q-6 -8 0 -16 M78 26 q-6 -8 0 -16 M98 30 q-6 -8 0 -16" fill="none" {...S} strokeWidth={2.5} opacity=".55" />
      <path d="M112 18 L70 62 M124 24 L78 64" {...S} strokeWidth={4} />
      <path d="M30 58 h100 a50 44 0 0 1 -100 0z" fill="#c9908f" {...S} />
      <path d="M38 58 q12 -10 24 0 q12 -10 24 0 q12 -10 24 0 q8 -7 14 -2" fill="none" {...S} strokeWidth={2.5} />
      <ellipse cx="80" cy="58" rx="50" ry="6" fill="#f3eee1" {...S} />
      <circle cx="62" cy="57" r="6" fill="#fff" {...S} strokeWidth={2} />
      <circle cx="62" cy="57" r="2.6" fill="#d6b874" />
      <path d="M92 54 l10 2 l-4 5z" fill="#86a897" {...S} strokeWidth={2} />
      <rect x="64" y="98" width="32" height="6" rx="3" fill="#c9908f" {...S} />
      {spark(24, 32)}
      {spark(140, 88, 5, '#86a897')}
    </Frame>
  )
}

export function JarArt({ label = 'A jar of date ideas' }: { label?: string }) {
  return (
    <Frame label={label}>
      {/* lid */}
      <rect x="56" y="14" width="48" height="12" rx="4" fill="#d6b874" {...S} />
      <path d="M62 20 h36" {...S} strokeWidth={2} opacity=".5" />
      {/* glass */}
      <path d="M60 26 h40 v6 q14 6 14 22 v40 q0 12 -12 12 h-44 q-12 0 -12 -12 v-40 q0 -16 14 -22z" fill="#eef3f1" {...S} />
      {/* folded notes */}
      <rect x="54" y="80" width="22" height="14" rx="2" fill="#c9908f" {...S} strokeWidth={2.5} transform="rotate(-12 65 87)" />
      <rect x="78" y="82" width="22" height="14" rx="2" fill="#86a897" {...S} strokeWidth={2.5} transform="rotate(10 89 89)" />
      <rect x="64" y="66" width="22" height="14" rx="2" fill="#d6b874" {...S} strokeWidth={2.5} transform="rotate(6 75 73)" />
      <rect x="86" y="62" width="18" height="12" rx="2" fill="#8fa5ba" {...S} strokeWidth={2.5} transform="rotate(-16 95 68)" />
      <rect x="52" y="60" width="18" height="12" rx="2" fill="#c69c7e" {...S} strokeWidth={2.5} transform="rotate(14 61 66)" />
      {/* shine */}
      <path d="M56 50 q-4 10 -3 26" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity=".9" />
      {/* heart tag */}
      <path d="M104 40 q10 -2 18 8" fill="none" {...S} strokeWidth={2} />
      <path d="M128 50 c-3 -6 -12 -4 -9 3 c1 3 6 7 9 9 c3 -2 8 -6 9 -9 c3 -7 -6 -9 -9 -3z" fill="#c9908f" {...S} strokeWidth={2.5} />
      {spark(28, 36)}
      {spark(142, 92, 5, '#86a897')}
    </Frame>
  )
}

/** Tasks: a clipboard checklist with two items ticked off and a pencil. */
export function ChecklistArt({ label = 'A clipboard checklist' }: { label?: string }) {
  const row = (y: number, done: boolean, w: number) => (
    <>
      <rect x="58" y={y} width="11" height="11" rx="2.5" fill={done ? '#86a897' : '#fff'} {...S} strokeWidth={2.5} />
      {done && <path d={`M60.5 ${y + 5.5} l3 3 l5 -6`} fill="none" {...S} strokeWidth={2.5} stroke="#fff" />}
      <path d={`M75 ${y + 5.5} h${w}`} fill="none" {...S} strokeWidth={2.5} opacity={done ? 0.35 : 0.8} />
    </>
  )
  return (
    <Frame label={label}>
      {/* board */}
      <rect x="44" y="16" width="72" height="92" rx="8" fill="#c69c7e" {...S} />
      {/* paper */}
      <rect x="51" y="26" width="58" height="76" rx="3" fill="#f5f4f1" {...S} strokeWidth={2.5} />
      {/* clip */}
      <rect x="66" y="10" width="28" height="14" rx="4" fill="#d6b874" {...S} />
      <circle cx="80" cy="15" r="2.5" fill="#fff" {...S} strokeWidth={2} />
      {row(36, true, 24)}
      {row(54, true, 18)}
      {row(72, false, 26)}
      {row(88, false, 14)}
      {/* pencil */}
      <g transform="rotate(32 128 74)">
        <rect x="123" y="44" width="10" height="44" rx="2" fill="#8fa5ba" {...S} strokeWidth={2.5} />
        <rect x="123" y="44" width="10" height="7" rx="2" fill="#c9908f" {...S} strokeWidth={2.5} />
        <path d="M123 88 l5 10 l5 -10z" fill="#f5e6c8" {...S} strokeWidth={2.5} />
      </g>
      {spark(28, 34)}
      {spark(138, 26, 5, '#c9908f')}
    </Frame>
  )
}

/** Calendar: a desk calendar page with one date circled by a heart. */
export function CalendarArt({ label = 'A calendar page' }: { label?: string }) {
  const cells = []
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++) cells.push(<rect key={`${r}-${c}`} x={53 + c * 11} y={50 + r * 12} width={7} height={7} rx={1.5} fill="#2a2a2e" opacity={r === 2 && c === 3 ? 0 : 0.18} />)
  return (
    <Frame label={label}>
      {/* back page */}
      <rect x="48" y="22" width="68" height="82" rx="8" fill="#ebe9e4" {...S} transform="rotate(5 82 63)" />
      {/* page */}
      <rect x="44" y="20" width="68" height="84" rx="8" fill="#fff" {...S} />
      {/* header band */}
      <path d="M44 28 q0 -8 8 -8 h52 q8 0 8 8 v10 h-68z" fill="#c9908f" {...S} />
      {/* rings */}
      <rect x="58" y="12" width="6" height="16" rx="3" fill="#d6b874" {...S} strokeWidth={2.5} />
      <rect x="92" y="12" width="6" height="16" rx="3" fill="#d6b874" {...S} strokeWidth={2.5} />
      {cells}
      {/* the circled day */}
      <path d="M89.5 77 c-4 -7 -14 -5 -10.5 3 c1.5 3.5 7 7.5 10.5 10 c3.5 -2.5 9 -6.5 10.5 -10 c3.5 -8 -6.5 -10 -10.5 -3z" fill="#f2e8e6" stroke="#c9908f" strokeWidth={3} strokeLinejoin="round" />
      <rect x="86" y="77" width="7" height="7" rx="1.5" fill="#c9908f" />
      {spark(30, 40)}
      {spark(134, 30, 5, '#86a897')}
      {spark(130, 92, 4)}
    </Frame>
  )
}

export function RenovationArt({ label = 'A paint roller by a little house' }: { label?: string }) {
  return (
    <Frame label={label}>
      {/* house */}
      <path d="M34 60 l30 -26 l30 26 v40 h-60z" fill="#fff" {...S} />
      <path d="M28 62 l36 -32 l36 32" fill="none" {...S} strokeWidth={4} />
      <rect x="56" y="76" width="16" height="24" rx="3" fill="#d6b874" {...S} />
      <rect x="40" y="66" width="12" height="12" rx="2" fill="#a9c4d6" {...S} strokeWidth={2.5} />
      {/* fresh paint stripe */}
      <path d="M78 70 h12 v30 h-12z" fill="#86a897" opacity={0.55} />
      {/* paint roller */}
      <rect x="96" y="34" width="38" height="16" rx="6" fill="#86a897" {...S} transform="rotate(-12 115 42)" />
      <path d="M134 40 q10 -2 10 8 v10 q0 6 -8 7 l-20 3 v12" fill="none" {...S} strokeWidth={3} />
      <rect x="111" y="80" width="10" height="24" rx="4" fill="#c9908f" {...S} />
      {/* drip */}
      <path d="M104 52 q-2 6 1 8 q3 -2 1 -8z" fill="#86a897" stroke="#86a897" strokeWidth={1.5} />
      {spark(22, 32)}
      {spark(148, 92, 4, '#c9908f')}
      {spark(86, 22, 4.5, '#d6b874')}
    </Frame>
  )
}

export function ReceiptArt({ label = 'A receipt and a coin' }: { label?: string }) {
  return (
    <Frame label={label}>
      {/* receipt */}
      <path d={`M52 18 h60 v74 l-6 6 l-6 -6 l-6 6 l-6 -6 l-6 6 l-6 -6 l-6 6 l-6 -6 l-6 6 l-6 -6 z`} fill="#fff" {...S} />
      <rect x="62" y="28" width="28" height="5" rx="2.5" fill="#2a2a2e" opacity={0.75} />
      {[42, 52, 62].map((y) => (
        <g key={y}>
          <rect x="62" y={y} width="22" height="4" rx="2" fill="#2a2a2e" opacity={0.18} />
          <rect x="92" y={y} width="10" height="4" rx="2" fill="#2a2a2e" opacity={0.18} />
        </g>
      ))}
      <path d="M62 74 h40" stroke="#2a2a2e" strokeWidth={2} strokeDasharray="3 3" opacity={0.4} />
      <rect x="62" y="80" width="18" height="5" rx="2.5" fill="#86a897" />
      <rect x="88" y="80" width="14" height="5" rx="2.5" fill="#86a897" />
      {/* coin */}
      <circle cx="120" cy="84" r="15" fill="#d6b874" {...S} />
      <circle cx="120" cy="84" r="9" fill="none" stroke="#2a2a2e" strokeWidth={2} opacity={0.35} />
      {spark(34, 36)}
      {spark(136, 30, 5, '#c9908f')}
      {spark(30, 92, 4, '#86a897')}
    </Frame>
  )
}

/** Budgets: a piggy bank with a coin going in. */
export function PiggyArt({ label = 'A piggy bank with a coin' }: { label?: string }) {
  return (
    <Frame label={label}>
      {/* legs */}
      {[54, 70, 92, 106].map((x) => (
        <rect key={x} x={x} y="88" width="11" height="16" rx="4" fill="#d9a3a2" {...S} />
      ))}
      {/* tail */}
      <path d="M124 66 q12 -4 8 -12 q-4 -6 -8 2" fill="none" {...S} />
      {/* body */}
      <ellipse cx="82" cy="70" rx="44" ry="30" fill="#e8b9b8" {...S} />
      {/* ear */}
      <path d="M52 46 l-4 -16 l16 9 z" fill="#d9a3a2" {...S} />
      {/* snout */}
      <ellipse cx="40" cy="74" rx="10" ry="12" fill="#d9a3a2" {...S} />
      <circle cx="37" cy="70" r="2" fill={INK} />
      <circle cx="37" cy="78" r="2" fill={INK} />
      {/* eye */}
      <circle cx="56" cy="62" r="3.5" fill={INK} />
      {/* slot */}
      <rect x="74" y="42" width="20" height="5" rx="2.5" fill={INK} opacity={0.8} />
      {/* coin */}
      <circle cx="84" cy="24" r="11" fill="#d6b874" {...S} />
      <circle cx="84" cy="24" r="6" fill="none" stroke={INK} strokeWidth={2} opacity={0.35} />
      {spark(130, 28)}
      {spark(28, 40, 5, '#86a897')}
      {spark(140, 92, 4, '#c9908f')}
    </Frame>
  )
}

export function AlbumArt({ label = 'Two instant photos and a heart' }: { label?: string }) {
  return (
    <Frame label={label}>
      {/* back photo, tilted left */}
      <g transform="rotate(-10 62 62)">
        <rect x="30" y="22" width="56" height="66" rx="3" fill="#fbf8f2" {...S} />
        <rect x="37" y="29" width="42" height="40" fill="#b9cfc4" {...S} strokeWidth={2} />
        <path d="M37 69 l12 -14 l9 9 l7 -6 l14 11 z" fill="#86a897" {...S} strokeWidth={2} />
        <circle cx="70" cy="40" r="5" fill="#d6b874" {...S} strokeWidth={2} />
      </g>
      {/* front photo, tilted right */}
      <g transform="rotate(8 100 64)">
        <rect x="72" y="28" width="56" height="66" rx="3" fill="#fbf8f2" {...S} />
        <rect x="79" y="35" width="42" height="40" fill="#e8c9c8" {...S} strokeWidth={2} />
        {/* two little figures */}
        <circle cx="93" cy="52" r="6" fill="#fbf8f2" {...S} strokeWidth={2} />
        <circle cx="107" cy="52" r="6" fill="#fbf8f2" {...S} strokeWidth={2} />
        <path d="M84 75 q9 -16 18 0 q9 -16 18 0" fill="#c9908f" {...S} strokeWidth={2} />
        <path d="M86 84 h28" stroke={INK} strokeWidth={2} strokeLinecap="round" opacity={0.35} />
      </g>
      {/* tape */}
      <rect x="88" y="20" width="26" height="9" rx="2" fill="#d6b874" opacity={0.7} transform="rotate(8 101 24)" />
      {/* heart */}
      <path d="M128 92 c-8 -6 -14 -10 -14 -16 a6 6 0 0 1 14 -2 a6 6 0 0 1 14 2 c0 6 -6 10 -14 16 z" fill="#c9908f" {...S} />
      {spark(22, 30)}
      {spark(140, 22, 5, '#86a897')}
    </Frame>
  )
}
