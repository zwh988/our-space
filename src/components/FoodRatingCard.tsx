import type { FoodPlace, FoodRating, Member } from '../lib/types'
import { useFood } from '../state/Food'
import { PhotoRatingCard } from './PhotoRatingCard'

/** One person's tier, review and photos for a place. */
export function FoodRatingCard({ member, rating, place, editable }: { member: Member | null; rating?: FoodRating; place: FoodPlace; editable: boolean }) {
  const food = useFood()
  return (
    <PhotoRatingCard
      member={member}
      rating={rating}
      subject={place.name}
      bucket="food-photos"
      editable={editable}
      online={food.online}
      actions={{
        save: (tier, review, keep, fresh) => food.saveRating(place.id, tier, review, keep, fresh),
        clear: () => food.deleteRating(place.id),
      }}
      reviewPlaceholder="What did you order? Would you go back?"
      clearBody="Your tier, review and photos for this place will be removed. Your partner’s rating stays."
    />
  )
}
