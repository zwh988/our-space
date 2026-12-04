import { useEffect, useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'
import { backend } from '../data/backend'
import { daysAgoISO, todayISO } from '../lib/format'
import { Dialog } from './Dialog'

/** "$$" for price level 2 of 4 (Google's scale). */
export function priceLabel(level: number | null | undefined): string {
  return level ? '$'.repeat(level) : ''
}

/** Resolves a stored review photo to a URL the browser can show. */
export function useStoredPhoto(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setUrl(null)
    if (path) backend.foodPhotoUrl(path).then((u) => alive && setUrl(u), () => undefined)
    return () => {
      alive = false
    }
  }, [path])
  return url
}

export function StoredPhoto({ path, alt, className = '', onClick }: { path: string; alt: string; className?: string; onClick?(url: string): void }) {
  const url = useStoredPhoto(path)
  const img = url ? <img src={url} alt={alt} loading="lazy" /> : <span className="photo-pending" aria-label="Loading photo" />
  return onClick ? (
    <button type="button" className={`photo-tile ${className}`} onClick={() => url && onClick(url)} aria-label={`Open photo: ${alt}`}>
      {img}
    </button>
  ) : (
    <span className={`photo-tile ${className}`}>{img}</span>
  )
}

/** Small square for list rows: one of our own photos, or a plate icon. */
export function PlaceThumb({ photo, name }: { photo?: string | null; name: string }) {
  return photo ? (
    <StoredPhoto path={photo} alt={name} className="place-thumb" />
  ) : (
    <span className="place-thumb place-thumb-empty" aria-hidden>
      <UtensilsCrossed size={22} />
    </span>
  )
}

export function PhotoViewer({ url, caption, onClose }: { url: string | null; caption?: React.ReactNode; onClose(): void }) {
  return (
    <Dialog open={!!url} onClose={onClose} title="Photo" className="dialog-photo">
      {url && (
        <figure className="photo-viewer">
          <img src={url} alt="" />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      )}
    </Dialog>
  )
}

export type WhenChoice = 'today' | 'yesterday' | 'date' | 'unknown'

/** Today / Yesterday / Pick a date / Don't remember. Returns the chosen date (or null). */
export function useWhen() {
  const [when, setWhen] = useState<WhenChoice>('today')
  const [date, setDate] = useState(todayISO())
  const value: string | null = when === 'today' ? todayISO() : when === 'yesterday' ? daysAgoISO(1) : when === 'date' ? date || null : null
  const reset = () => {
    setWhen('today')
    setDate(todayISO())
  }
  return { when, setWhen, date, setDate, value, valid: when !== 'date' || !!date, reset }
}

export function WhenPicker({ w, label = 'Visited on' }: { w: ReturnType<typeof useWhen>; label?: string }) {
  const choices: [WhenChoice, string][] = [
    ['today', 'Today'],
    ['yesterday', 'Yesterday'],
    ['date', 'Pick a date'],
    ['unknown', 'Don’t remember'],
  ]
  return (
    <>
      <div className="when-choices" role="radiogroup" aria-label="When">
        {choices.map(([k, text]) => (
          <button key={k} type="button" role="radio" aria-checked={w.when === k} className={`when-chip ${w.when === k ? 'on' : ''}`} onClick={() => w.setWhen(k)}>
            {text}
          </button>
        ))}
      </div>
      {w.when === 'date' && (
        <label className="field">
          <span>{label}</span>
          <input type="date" value={w.date} max={todayISO()} onChange={(e) => w.setDate(e.target.value)} />
        </label>
      )}
      {w.when === 'unknown' && <p className="muted small">It’ll be saved without a date. You can add one later.</p>}
    </>
  )
}
