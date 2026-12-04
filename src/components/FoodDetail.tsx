import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, CalendarCheck, Clock, ExternalLink, Globe, MapPin, Navigation, Pencil, Phone, RotateCcw, Star, Trash2, X } from 'lucide-react'
import type { FoodPlace, FoodVisit } from '../lib/types'
import { directionsLink, googlePlacesEnabled, mapsLink, placeDetails, placePhotoUrl, type PlaceDetails, type PlacePhotoRef } from '../lib/places'
import { errorMessage, formatDate, todayISO, watchedLabel } from '../lib/format'
import { useFood } from '../state/Food'
import { useSession } from '../state/Session'
import { ConfirmDialog, Dialog } from './Dialog'
import { PixelAvatar } from './PixelAvatar'
import { BowlArt } from './Illustrations'
import { EditPlaceDialog } from './PlaceForm'
import { FoodRatingCard } from './FoodRatingCard'
import { priceLabel } from './FoodBits'
import { PhotoViewer } from './Photos'
import { useWhen, WhenPicker } from './WhenPicker'

/** How many of Google's photos to show. Each is a billed request, so keep it small. */
const GOOGLE_PHOTOS = 5

/**
 * Food place detail. Like the movie detail it renders once; CSS makes it a side panel on
 * wide screens and a full-screen sheet on narrow ones.
 */
export function FoodDetail({ placeId, onClose }: { placeId: string; onClose(): void }) {
  const food = useFood()
  const place = food.place(placeId)

  useEffect(() => {
    // Escape closes the detail, unless a dialog is open on top of it: then Escape is the dialog's.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside className="detail" aria-label="Place details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{place?.name ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {place ? (
          <PlaceBody key={place.id} place={place} onGone={onClose} />
        ) : (
          <div className="empty-state">
            <div className="empty-art">
              <BowlArt />
            </div>
            <h3>{food.loaded ? 'This place isn’t on your list any more' : 'Loading…'}</h3>
          </div>
        )}
      </div>
    </aside>
  )
}

function PlaceBody({ place, onGone }: { place: FoodPlace; onGone(): void }) {
  const food = useFood()
  const { me, partner, memberById, user } = useSession()
  const visits = food.visits(place.id)
  const ratings = food.ratings(place.id)
  const myRating = ratings.find((r) => r.userId === user?.id)
  const partnerRating = partner ? ratings.find((r) => r.userId === partner.userId) : undefined
  const [google, setGoogle] = useState<PlaceDetails | null>(null)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const [visitOpen, setVisitOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const adder = memberById(place.addedBy)

  // Keep the list behind the detail on the place's own tab: logging the first visit moves it to
  // Visited, deleting the last visit moves it back to To try.
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const visited = visits.length > 0
  useEffect(() => {
    const tab = pathname.endsWith('/visited') ? 'visited' : pathname.endsWith('/to-try') ? 'to-try' : null
    const want = visited ? 'visited' : 'to-try'
    // Only the open place carries over; each tab has its own sorts and filters.
    if (tab && tab !== want) navigate(`/explore/food/${want}?p=${encodeURIComponent(place.id)}`, { replace: true })
  }, [visited, pathname, navigate, place.id])

  useEffect(() => {
    let alive = true
    setGoogleError(null)
    if (!place.googlePlaceId || !googlePlacesEnabled) return
    placeDetails(place.googlePlaceId)
      .then((d) => alive && setGoogle(d))
      .catch((e) => alive && setGoogleError(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [place.googlePlaceId, food.online])

  const meta = [place.cuisine, place.area, priceLabel(place.priceLevel)].filter(Boolean).join(' · ')

  return (
    <>
      {place.googlePlaceId && googlePlacesEnabled ? (
        google ? (
          <GoogleGallery photos={google.photos.slice(0, GOOGLE_PHOTOS)} name={place.name} />
        ) : (
          <div className="place-hero place-hero-empty">{!googleError && <span className="photo-pending" aria-label="Loading photos" />}</div>
        )
      ) : (
        <div className="place-hero place-hero-empty">
          <BowlArt label="" />
        </div>
      )}

      <div className="detail-head">
        <h2>{place.name}</h2>
        {meta && <p className="detail-meta">{meta}</p>}
      </div>

      <div className="detail-status">
        {google?.closed && <span className="status-pill status-closed">Closed {google.closed}</span>}
        {!google?.closed && google?.openNow != null && (
          <span className={`status-pill ${google.openNow ? 'status-open' : 'status-shut'}`}>{google.openNow ? 'Open now' : 'Closed now'}</span>
        )}
        {visits.length === 0 ? (
          <span className="status-pill status-list">
            To try · added by {adder?.displayName ?? 'someone'} {formatDate(place.createdAt)}
          </span>
        ) : (
          <span className="status-pill status-watched">
            <CalendarCheck size={16} aria-hidden /> Been {visits.length > 1 ? `${visits.length}×` : 'here'}
            {visits[0].visitedOn ? `${visits.length > 1 ? ' · last ' : ' · '}${formatDate(visits[0].visitedOn)}` : ''}
          </span>
        )}
      </div>

      <div className="detail-actions">
        <button className="btn primary" disabled={!food.online} onClick={() => setVisitOpen(true)}>
          {visits.length ? <RotateCcw size={18} aria-hidden /> : <CalendarCheck size={18} aria-hidden />}
          {visits.length ? 'We went again' : 'We went here'}
        </button>
        <a className="btn" href={mapsLink(place, google?.mapsUri)} target="_blank" rel="noopener noreferrer">
          <MapPin size={18} aria-hidden /> Open in Google Maps
        </a>
        <a className="btn" href={directionsLink(place)} target="_blank" rel="noopener noreferrer">
          <Navigation size={18} aria-hidden /> Directions
        </a>
        <button className="btn ghost" disabled={!food.online} onClick={() => setEditOpen(true)}>
          <Pencil size={18} aria-hidden /> Edit
        </button>
      </div>

      {place.notes && <p className="overview place-notes">{place.notes}</p>}

      {place.googlePlaceId && googlePlacesEnabled && (
        <section className="google-info" aria-label="From Google Maps">
          {google ? (
            <>
              <ul className="google-facts">
                {google.rating != null && (
                  <li>
                    <Star size={16} aria-hidden /> {google.rating.toFixed(1)} on Google
                    {google.ratingCount ? <span className="muted"> ({google.ratingCount.toLocaleString()} reviews)</span> : null}
                  </li>
                )}
                {google.address && (
                  <li>
                    <MapPin size={16} aria-hidden /> {google.address}
                  </li>
                )}
                {google.phone && (
                  <li>
                    <Phone size={16} aria-hidden /> <a href={`tel:${google.phone.replace(/[^\d+]/g, '')}`}>{google.phone}</a>
                  </li>
                )}
                {google.website && (
                  <li>
                    <Globe size={16} aria-hidden />{' '}
                    <a href={google.website} target="_blank" rel="noopener noreferrer">
                      {hostOf(google.website)} <ExternalLink size={12} aria-hidden />
                    </a>
                  </li>
                )}
              </ul>
              {google.hours.length > 0 && (
                <details className="google-hours">
                  <summary>
                    <Clock size={16} aria-hidden /> Opening hours
                  </summary>
                  <ul>
                    {google.hours.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          ) : googleError ? (
            <p className="muted small">{food.online ? `Couldn’t load Google Maps details: ${googleError}` : 'Google Maps details and photos need a connection.'}</p>
          ) : (
            <p className="muted small">Loading Google Maps details…</p>
          )}
          <p className="google-credit">Details and photos from Google Maps</p>
        </section>
      )}

      <h3 className="section-title">Our ratings</h3>
      <div className="rating-cards">
        <FoodRatingCard member={me} rating={myRating} place={place} editable />
        {partner ? (
          <FoodRatingCard member={partner} rating={partnerRating} place={place} editable={false} />
        ) : (
          <p className="muted">Your partner’s rating will appear here once they join.</p>
        )}
      </div>

      {visits.length > 0 && (
        <>
          <h3 className="section-title">Visits</h3>
          <ul className="watch-history">
            {visits.map((v) => (
              <VisitRow key={v.id} v={v} />
            ))}
          </ul>
        </>
      )}

      <div className="detail-danger">
        <button className="btn ghost danger-text" disabled={!food.online} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} aria-hidden /> Remove this place
        </button>
      </div>

      <VisitDialog open={visitOpen} onClose={() => setVisitOpen(false)} place={place} />
      <EditPlaceDialog open={editOpen} onClose={() => setEditOpen(false)} place={place} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Remove this place?"
        body={`“${place.name}” will be removed for both of you, with its visits and both your ratings, reviews and photos. This can’t be undone.`}
        confirmLabel="Remove"
        danger
        onConfirm={async () => {
          if (await food.deletePlace(place)) onGone()
        }}
      />
    </>
  )
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** A swipeable strip of Google's photos, each credited to the person who took it. */
function GoogleGallery({ photos, name }: { photos: PlacePhotoRef[]; name: string }) {
  const [viewing, setViewing] = useState<{ url: string; ref: PlacePhotoRef } | null>(null)
  if (photos.length === 0) {
    return (
      <div className="place-hero place-hero-empty">
        <BowlArt label="" />
      </div>
    )
  }
  return (
    <>
      <div className="place-hero gallery" role="list" aria-label={`Photos of ${name} from Google Maps`}>
        {photos.map((p, i) => (
          <GooglePhoto key={p.name} photo={p} alt={`${name}, photo ${i + 1}`} onOpen={(url) => setViewing({ url, ref: p })} />
        ))}
      </div>
      <PhotoViewer url={viewing?.url ?? null} onClose={() => setViewing(null)} caption={viewing && <Attribution photo={viewing.ref} />} />
    </>
  )
}

function GooglePhoto({ photo, alt, onOpen }: { photo: PlacePhotoRef; alt: string; onOpen(url: string): void }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    placePhotoUrl(photo, 800).then(
      (u) => alive && setUrl(u),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
    }
  }, [photo])
  if (failed) return null
  return (
    <figure className="gallery-item" role="listitem">
      {url ? (
        <button type="button" className="gallery-open" onClick={() => onOpen(url)} aria-label={`Open ${alt}`}>
          <img src={url} alt={alt} referrerPolicy="no-referrer" />
        </button>
      ) : (
        <span className="photo-pending" aria-label="Loading photo" />
      )}
      <figcaption>
        <Attribution photo={photo} />
      </figcaption>
    </figure>
  )
}

function Attribution({ photo }: { photo: PlacePhotoRef }) {
  const a = photo.attributions[0]
  if (!a) return <>Google Maps</>
  return (
    <>
      Photo:{' '}
      {a.uri ? (
        <a href={a.uri} target="_blank" rel="noopener noreferrer">
          {a.displayName}
        </a>
      ) : (
        a.displayName
      )}
    </>
  )
}

function VisitRow({ v }: { v: FoodVisit }) {
  const food = useFood()
  const { memberById } = useSession()
  const [editing, setEditing] = useState(false)
  const [date, setDate] = useState(v.visitedOn ?? '')
  const [confirm, setConfirm] = useState(false)
  const who = memberById(v.addedBy)
  return (
    <li className="watch-row">
      <Clock size={16} aria-hidden />
      {editing ? (
        <>
          <input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} aria-label="Visit date (leave empty if you don't remember)" />
          <button
            className="btn small primary"
            disabled={!food.online}
            onClick={async () => {
              if (await food.updateVisit(v.id, date || null)) setEditing(false)
            }}
          >
            Save
          </button>
          <button className="btn small ghost" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </>
      ) : (
        <>
          <span className={`watch-date ${v.visitedOn ? '' : 'muted'}`}>{v.visitedOn ? formatDate(v.visitedOn) : 'Date not recorded'}</span>
          {who && (
            <span className="watch-who">
              <PixelAvatar avatar={who.avatar} size={20} /> logged by {who.displayName}
            </span>
          )}
          <span className="spacer" />
          <button className="icon-btn" aria-label="Change date" onClick={() => setEditing(true)} disabled={!food.online}>
            <Pencil size={16} />
          </button>
          <button className="icon-btn" aria-label="Delete this visit" onClick={() => setConfirm(true)} disabled={!food.online}>
            <Trash2 size={16} />
          </button>
        </>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this visit?"
        body={`This visit (${watchedLabel(v.visitedOn)}) will be removed. Ratings are kept.`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void food.deleteVisit(v.id)}
      />
    </li>
  )
}

function VisitDialog({ open, onClose, place }: { open: boolean; onClose(): void; place: FoodPlace }) {
  const food = useFood()
  const when = useWhen()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) when.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return (
    <Dialog open={open} onClose={onClose} title="When did you go?" className="dialog-small">
      <p className="dialog-text">“{place.name}” goes into your Visited list.</p>
      <WhenPicker w={when} label="Visited on" />
      <div className="row-end">
        <button className="btn ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn primary"
          disabled={!when.valid || busy || !food.online}
          onClick={async () => {
            setBusy(true)
            const ok = await food.logVisit(place.id, when.value)
            setBusy(false)
            if (ok) onClose()
          }}
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
    </Dialog>
  )
}
