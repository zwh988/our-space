import type { Tier } from './types'

export interface TierInfo {
  tier: Tier
  label: string
  meaning: string
  color: string
  ink: string
}

// Tiers describe personal enjoyment. They are never converted to numbers or averaged.
export const TIERS: TierInfo[] = [
  { tier: 'S', label: 'Masterpiece', meaning: 'Absolutely loved it', color: '#e6a3b2', ink: '#4a1524' },
  { tier: 'A', label: 'Excellent', meaning: 'Really enjoyed it', color: '#ecbb8f', ink: '#4a2a0c' },
  { tier: 'B', label: 'Good', meaning: 'Glad I watched it', color: '#e6d290', ink: '#433608' },
  { tier: 'C', label: 'Okay', meaning: 'Mixed feelings', color: '#a9cfbd', ink: '#173d2e' },
  { tier: 'D', label: 'Poor', meaning: "Didn't enjoy it", color: '#b6bde3', ink: '#1e2452' },
]

export const TIER_ORDER: Record<Tier, number> = { S: 0, A: 1, B: 2, C: 3, D: 4 }

export function tierInfo(t: Tier): TierInfo {
  return TIERS[TIER_ORDER[t]]
}

/**
 * Compares two people's tiers for sorting: S first, unrated last. Only used for ordering;
 * tiers are never turned into numbers to average or display.
 */
export function compareTiers(a: Tier | null | undefined, b: Tier | null | undefined): number {
  const rank = (t: Tier | null | undefined) => (t ? TIER_ORDER[t] : TIERS.length)
  return rank(a) - rank(b)
}
