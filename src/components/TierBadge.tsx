import type { Tier } from '../lib/types'
import { tierInfo } from '../lib/tiers'

/** Sticker-style tier badge. Always shows the letter; `showLabel` adds the meaning. */
export function TierBadge({ tier, size = 'md', showLabel = false }: { tier: Tier; size?: 'sm' | 'md' | 'lg'; showLabel?: boolean }) {
  const t = tierInfo(tier)
  return (
    <span className={`tier-badge tier-${size}`} title={`${t.tier} — ${t.label}: ${t.meaning}`}>
      <span className="tier-letter" style={{ background: t.color, color: t.ink }} aria-label={`Tier ${t.tier}, ${t.label}`}>
        {t.tier}
      </span>
      {showLabel && <span className="tier-label">{t.label}</span>}
    </span>
  )
}

export function NoTier({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`tier-badge tier-${size}`} title="Not rated yet">
      <span className="tier-letter tier-none" aria-label="Not rated">
        ?
      </span>
    </span>
  )
}
