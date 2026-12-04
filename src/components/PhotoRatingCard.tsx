import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Pencil, Trash2, X } from 'lucide-react'
import type { Member, PhotoBucket, Tier } from '../lib/types'
import { backend } from '../data/backend'
import { compressPhoto } from '../lib/photos'
import { errorMessage, formatDate } from '../lib/format'
import type { PhotoRatingActions } from '../state/householdData'
import { useToast } from '../state/Toasts'
import { NoTier, TierBadge } from './TierBadge'
import { PixelAvatar } from './PixelAvatar'
import { ConfirmDialog } from './Dialog'
import { TierPicker } from './RatingEditor'
import { PhotoViewer, StoredPhoto } from './Photos'

export const MAX_PHOTOS = 4

export interface PhotoRating {
  tier: Tier
  review: string | null
  photos: string[]
  updatedAt: string
}

interface CardProps {
  member: Member | null
  rating?: PhotoRating
  /** What's being rated, for alt text and captions ("Noodle Lantern"). */
  subject: string
  bucket: PhotoBucket
  editable: boolean
  online: boolean
  actions: PhotoRatingActions
  reviewPlaceholder: string
  /** Shown when clearing: "…for this place." */
  clearBody: string
}

/** One person's tier, review and photos (a food place, a date). Only the signed-in person's is editable. */
export function PhotoRatingCard(props: CardProps) {
  const { member, rating, subject, bucket, editable } = props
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
        <PhotoRatingForm {...props} onDone={() => setEditing(false)} startOpen={editing} />
      ) : rating ? (
        <div className="rating-view">
          <TierBadge tier={rating.tier} size="lg" showLabel />
          {rating.review ? <blockquote className="review">{rating.review}</blockquote> : <p className="muted">No review written.</p>}
          {rating.photos.length > 0 && (
            <div className="review-photos">
              {rating.photos.map((p, i) => (
                <StoredPhoto key={p} bucket={bucket} path={p} alt={`${name}'s photo ${i + 1} of ${subject}`} onClick={setViewing} />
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
      <PhotoViewer url={viewing} onClose={() => setViewing(null)} caption={`${name} · ${subject}`} />
    </section>
  )
}

interface NewPhoto {
  blob: Blob
  preview: string
}

function PhotoRatingForm({
  rating,
  bucket,
  online,
  actions,
  reviewPlaceholder,
  clearBody,
  onDone,
  startOpen,
}: CardProps & { onDone(): void; startOpen: boolean }) {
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
  const [shown, setShown] = useState(rating)
  if (rating !== shown) {
    setShown(rating)
    if (!startOpen) {
      setTier(rating?.tier ?? null)
      setReview(rating?.review ?? '')
      setKeep(rating?.photos ?? [])
    }
  }

  // Free preview memory when the form goes away.
  const freshRef = useRef(fresh)
  useEffect(() => {
    freshRef.current = fresh
  }, [fresh])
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
    const ok = await actions.save(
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
        <textarea value={review} onChange={(e) => setReview(e.target.value)} rows={3} maxLength={4000} placeholder={reviewPlaceholder} />
      </label>
      <div className="field">
        <span>
          Photos (optional, up to {MAX_PHOTOS})
        </span>
        <div className="review-photos editing">
          {keep.map((p, i) => (
            <span key={p} className="photo-edit">
              <StoredPhoto bucket={bucket} path={p} alt={`Your photo ${i + 1}`} />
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
        <button className="btn primary" onClick={() => void save()} disabled={!tier || busy || preparing || !online}>
          {busy ? (fresh.length ? 'Uploading…' : 'Saving…') : 'Save rating'}
        </button>
      </div>
      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear your rating?"
        body={clearBody}
        confirmLabel="Clear rating"
        danger
        onConfirm={async () => {
          if (await actions.clear()) onDone()
        }}
      />
    </div>
  )
}
