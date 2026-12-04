/** Small scrapbook decorations: PNGs in public/art/decor/. Purely decorative, hidden from assistive tech. */
import { artUrl } from '../lib/art'

const img = (file: string, size: number, className: string) => (
  <img className={`decor ${className}`} src={artUrl(`decor/${file}.png`)} width={size} height={size} alt="" aria-hidden draggable={false} />
)

export function Tape({ variant = 'gold', rotate = -4, className = '' }: { variant?: 'gold' | 'mint'; rotate?: number; className?: string }) {
  return (
    <img
      className={`tape ${className}`}
      src={artUrl(`decor/${variant === 'mint' ? 'tape-mint' : 'tape'}.png`)}
      style={{ transform: `rotate(${rotate}deg)` }}
      alt=""
      aria-hidden
      draggable={false}
    />
  )
}

export function Sparkle({ size = 18, variant = 'gold', className = '' }: { size?: number; variant?: 'gold' | 'pink'; className?: string }) {
  return img(variant === 'pink' ? 'sparkle-pink' : 'sparkle', size, className)
}

export function Heart({ size = 18, className = '' }: { size?: number; className?: string }) {
  return img('heart', size, className)
}

export function PixelStar({ size = 16, className = '' }: { size?: number; className?: string }) {
  return img('pixel-star', size, `pixel ${className}`)
}
