import { artUrl } from '../lib/art'

/** The avatar choices. Each one's picture is public/art/avatars/<key>.png (square). */
export const AVATARS: Record<string, { label: string }> = {
  cat: { label: 'Cat' },
  frog: { label: 'Frog' },
  fox: { label: 'Fox' },
  bunny: { label: 'Bunny' },
  bear: { label: 'Bear' },
  ghost: { label: 'Ghost' },
}

export const AVATAR_KEYS = Object.keys(AVATARS)

export function PixelAvatar({ avatar, size = 40, title, ring }: { avatar: string; size?: number; title?: string; ring?: string }) {
  const key = AVATARS[avatar] ? avatar : 'cat'
  return (
    <img
      className="pixel-avatar"
      src={artUrl(`avatars/${key}.png`)}
      width={size}
      height={size}
      alt={title ?? AVATARS[key].label}
      title={title}
      draggable={false}
      style={ring ? { boxShadow: `0 0 0 3px ${ring}` } : undefined}
    />
  )
}
