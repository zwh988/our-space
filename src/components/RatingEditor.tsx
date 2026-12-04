import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Member, MovieMeta, Rating, Tier } from '../lib/types'
import { TIERS } from '../lib/tiers'
import { formatDate } from '../lib/format'
import { useCollection } from '../state/Collection'
import { NoTier, TierBadge } from './TierBadge'
import { PixelAvatar } from './PixelAvatar'
import { ConfirmDialog } from './Dialog'

/** One person's rating card. Editable only for the signed-in person. */
export function RatingCard({ member, rating, meta, editable }: { member: Member | null; rating?: Rating; meta: MovieMeta; editable: boolean }) {
  const [editing, setEditing] = useState(false)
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
        <RatingForm meta={meta} rating={rating} onDone={() => setEditing(false)} startOpen={editing} />
      ) : rating ? (
        <div className="rating-view">
          <TierBadge tier={rating.tier} size="lg" showLabel />
          {rating.review ? <blockquote className="review">{rating.review}</blockquote> : <p className="muted">No review written.</p>}
        </div>
      ) : (
        <div className="rating-view">
          <NoTier size="lg" />
          <p className="muted">Not rated yet.</p>
        </div>
      )}
    </section>
  )
}

function RatingForm({ meta, rating, onDone, startOpen }: { meta: MovieMeta; rating?: Rating; onDone(): void; startOpen: boolean }) {
  const c = useCollection()
  const [tier, setTier] = useState<Tier | null>(rating?.tier ?? null)
  const [review, setReview] = useState(rating?.review ?? '')
  const [busy, setBusy] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const stored = c.movieByTmdb(meta.tmdbId, meta.kind)

  // If the saved rating changes underneath (other device), reset the draft only when not editing it.
  const [shown, setShown] = useState(rating)
  if (rating !== shown) {
    setShown(rating)
    if (!startOpen) {
      setTier(rating?.tier ?? null)
      setReview(rating?.review ?? '')
    }
  }

  const save = async () => {
    if (!tier) return
    setBusy(true)
    const ok = await c.saveRating(meta, tier, review.trim() || null)
    setBusy(false)
    if (ok) onDone()
  }

  return (
    <div className="rating-form">
      <TierPicker tier={tier} onChange={setTier} />
      <label className="field">
        <span>Review (optional)</span>
        <textarea value={review} onChange={(e) => setReview(e.target.value)} rows={3} maxLength={4000} placeholder="What stuck with you?" />
      </label>
      <div className="row-end">
        {rating && stored && (
          <button className="btn ghost danger-text" onClick={() => setConfirmClear(true)} disabled={busy}>
            <Trash2 size={16} aria-hidden /> Clear
          </button>
        )}
        {startOpen && (
          <button className="btn ghost" onClick={onDone} disabled={busy}>
            Cancel
          </button>
        )}
        <button className="btn primary" onClick={save} disabled={!tier || busy || !c.online}>
          {busy ? 'Saving…' : 'Save rating'}
        </button>
      </div>
      {stored && (
        <ConfirmDialog
          open={confirmClear}
          onClose={() => setConfirmClear(false)}
          title="Clear your rating?"
          body="Your tier and review for this movie will be removed. Your partner’s rating stays."
          confirmLabel="Clear rating"
          danger
          onConfirm={async () => {
            if (await c.deleteRating(stored.id)) onDone()
          }}
        />
      )}
    </div>
  )
}

/** The S–D choice used by every rating form. */
export function TierPicker({ tier, onChange }: { tier: Tier | null; onChange(t: Tier): void }) {
  return (
    <>
      <div className="tier-picker" role="radiogroup" aria-label="Your tier">
        {TIERS.map((t) => (
          <button
            key={t.tier}
            type="button"
            role="radio"
            aria-checked={tier === t.tier}
            aria-label={`${t.tier}, ${t.label}`}
            className={`tier-option ${tier === t.tier ? 'selected' : ''}`}
            style={{ ['--tier' as string]: t.color, ['--tier-ink' as string]: t.ink }}
            onClick={() => onChange(t.tier)}
          >
            <span className="tier-option-letter">{t.tier}</span>
            <span className="tier-option-label">{t.label}</span>
          </button>
        ))}
      </div>
      {tier && <p className="tier-meaning">{TIERS.find((t) => t.tier === tier)!.meaning}</p>}
    </>
  )
}
