import { UtensilsCrossed } from 'lucide-react'
import { StoredPhoto } from './Photos'

/** "$$" for price level 2 of 4 (Google's scale). */
export function priceLabel(level: number | null | undefined): string {
  return level ? '$'.repeat(level) : ''
}

/** Small square for list rows: one of our own photos, or a plate icon. */
export function PlaceThumb({ photo, name }: { photo?: string | null; name: string }) {
  return photo ? (
    <StoredPhoto bucket="food-photos" path={photo} alt={name} className="place-thumb" />
  ) : (
    <span className="place-thumb place-thumb-empty" aria-hidden>
      <UtensilsCrossed size={22} />
    </span>
  )
}
