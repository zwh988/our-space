import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Pencil, Trash2, X } from 'lucide-react'
import type { FoodPlace, FoodRating, Member, Tier } from '../lib/types'
import { backend } from '../data/backend'
import { compressPhoto } from '../lib/photos'
import { errorMessage, formatDate } from '../lib/format'
import { useFood } from '../state/Food'
import { useToast } from '../state/Toasts'
import { NoTier, TierBadge } from './TierBadge'
import { PixelAvatar } from './PixelAvatar'
import { ConfirmDialog } from './Dialog'
import { TierPicker } from './RatingEditor'
import { PhotoViewer, StoredPhoto } from './FoodBits'

export const MAX_PHOTOS = 4

/** One person's tier, review and photos for a place. Only the signed-in person's is editable. */
export function FoodRatingCard({ member, rating, place, editable }: { member: Member | null; rating?: FoodRating; place: FoodPlace; editable: boolean }) {
  const [editing, setEditing] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  const name = member?.displayName ?? 'Partner'
  return (
    <section className={`rating-card ${editable ? 'rating-mine' : ''}`} aria-label={`${name}'s rating`}>
      <header className="rating-card-head">
        <PixelAvatar avatar={member?.avatar ?? 'cat'} size={32} />
        <div>
          <strong>{editable ? `You (${name})` : name}</strong>
          {rating && <small>Updated {formatDate(rating.updatedAt)}</small>}
        </div>
        {editable && rating && !editing && (
          <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Edit your rating">
            <Pencil size={18} />
          </button>
        )}
      </header>
      {editing || (editable && !rating) ? (
        <FoodRatingForm place={place} rating={rating} onDone={() => setEditing(false)} startOpen={editing} />
      ) : rating ? (
        <div className="rating-view">
          <TierBadge tier={rating.tier} size="lg" showLabel />
          {rating.review ? <blockquote className="review">{rating.review}</blockquote> : <p className="muted">No review written.</p>}
          {rating.photos.length > 0 && (
            <div className="review-photos">
              {rating.photos.map((p, i) => (
                <StoredPhoto key={p} path={p} alt={`${name}'s photo ${i + 1} of ${place.name}`} onClick={setViewing} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rating-view">
          <NoTier size="lg" />
          <p className="muted">Not rated yet.</p>
        </div>
      )}
      <PhotoViewer url={viewing} onClose={() => setViewing(null)} caption={`${name} · ${place.name}`} />
    </section>
  )
}

interface NewPhoto {
  blob: Blob
  preview: string
}

function FoodRatingForm({ place, rating, onDone, startOpen }: { place: FoodPlace; rating?: FoodRating; onDone(): void; startOpen: boolean }) {
  const food = useFood()
  const toast = useToast()
  const [tier, setTier] = useState<Tier | null>(rating?.tier ?? null)
  const [review, setReview] = useState(rating?.review ?? '')
  const [keep, setKeep] = useState<string[]>(rating?.photos ?? [])
  const [fresh, setFresh] = useState<NewPhoto[]>([])
  const [preparing, setPreparing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  // If the saved rating changes underneath (other device), reset the draft only when not editing it.
  useEffect(() => {
    if (!startOpen) {
      setTier(rating?.tier ?? null)
      setReview(rating?.review ?? '')
      setKeep(rating?.photos ?? [])
    }
  }, [rating, startOpen])

  // Free preview memory when the form goes away.
  const freshRef = useRef(fresh)
  freshRef.current = fresh
  useEffect(() => () => freshRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  const total = keep.length + fresh.length
  const room = MAX_PHOTOS - total

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const chosen = [...files].slice(0, room)
    if (files.length > room) toast.error(`Up to ${MAX_PHOTOS} photos per review.`)
    setPreparing(true)
    // The demo keeps photos in browser storage, so it shrinks them further.
    const [side, q] = backend.mode === 'demo' ? [640, 0.7] : [1600, 0.82]
    const ready: NewPhoto[] = []
    for (const f of chosen) {
      try {
        const blob = await compressPhoto(f, side, q)
        ready.push({ blob, preview: URL.createObjectURL(blob) })
      } catch (e) {
        toast.error(errorMessage(e))
      }
    }
    setFresh((prev) => [...prev, ...ready].slice(0, MAX_PHOTOS))
    setPreparing(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  const save = async () => {
    if (!tier) return
    setBusy(true)
    const ok = await food.saveRating(
      place.id,
      tier,
      review.trim() || null,
      keep,
      fresh.map((p) => p.blob),
    )
    setBusy(false)
    if (ok) {
      fresh.forEach((p) => URL.revokeObjectURL(p.preview))
      setFresh([])
      onDone()
    }
  }

  return (
    <div className="rating-form">
      <TierPicker tier={tier} onChange={setTier} />
      <label className="field">
        <span>Review (optional)</span>
        <textarea value={review} onChange={(e) => setReview(e.target.value)} rows={3} maxLength={4000} placeholder="What did you order? Would you go back?" />
      </label>
      <div className="field">
        <span>
          Photos (optional, up to {MAX_PHOTOS})
        </span>
        <div className="review-photos editing">
          {keep.map((p, i) => (
            <span key={p} className="photo-edit">
              <StoredPhoto path={p} alt={`Your photo ${i + 1}`} />
              <button type="button" className="photo-remove" aria-label={`Remove photo ${i + 1}`} onClick={() => setKeep((k) => k.filter((x) => x !== p))}>
                <X size={16} />
              </button>
            </span>
          ))}
          {fresh.map((p, i) => (
            <span key={p.preview} className="photo-edit">
              <span className="photo-tile">
                <img src={p.preview} alt={`New photo ${i + 1}`} />
              </span>
              <button
                type="button"
                className="photo-remove"
                aria-label={`Remove new photo ${i + 1}`}
                onClick={() => {
                  URL.revokeObjectURL(p.preview)
                  setFresh((f) => f.filter((x) => x !== p))
                }}
              >
                <X size={16} />
              </button>
            </span>
          ))}
          {room > 0 && (
            <button type="button" className="photo-add" aria-label="Add a photo" onClick={() => fileInput.current?.click()} disabled={preparing || busy}>
              <ImagePlus size={22} aria-hidden />
              <span>{preparing ? '…' : 'Add'}</span>
            </button>
          )}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
      </div>
      <div className="row-end">
        {rating && (
          <button className="btn ghost danger-text" onClick={() => setConfirmClear(true)} disabled={busy}>
            <Trash2 size={16} aria-hidden /> Clear
          </button>
        )}
        {startOpen && (
          <button
            className="btn ghost"
            onClick={() => {
              fresh.forEach((p) => URL.revokeObjectURL(p.preview))
              setFresh([])
              setKeep(rating?.photos ?? [])
              onDone()
            }}
            disabled={busy}
          >
            Cancel
          </button>
        )}
        <button className="btn primary" onClick={() => void save()} disabled={!tier || busy || preparing || !food.online}>
          {busy ? (fresh.length ? 'Uploading…' : 'Saving…') : 'Save rating'}
        </button>
      </div>
      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear your rating?"
        body="Your tier, review and photos for this place will be removed. Your partner’s rating stays."
        confirmLabel="Clear rating"
        danger
        onConfirm={async () => {
          if (await food.deleteRating(place.id)) onDone()
        }}
      />
    </div>
  )
}
