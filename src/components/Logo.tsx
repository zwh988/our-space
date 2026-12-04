import { artUrl } from '../lib/art'

/** App mark (public/art/logo.png): a little house with a heart window. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return <img src={artUrl('logo.png')} width={size} height={size} alt="" aria-hidden className="logo-mark" draggable={false} />
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-word">
        Our <span>Space</span>
      </span>
    </span>
  )
}
