import { AVATARS, AVATAR_KEYS, PixelAvatar } from './PixelAvatar'

export function AvatarPicker({ value, onChange }: { value: string; onChange(v: string): void }) {
  return (
    <div className="avatar-picker" role="radiogroup" aria-label="Avatar">
      {AVATAR_KEYS.map((k) => (
        <button type="button" key={k} role="radio" aria-checked={value === k} className={`avatar-option ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>
          <PixelAvatar avatar={k} size={48} />
          <span>{AVATARS[k].label}</span>
        </button>
      ))}
    </div>
  )
}
