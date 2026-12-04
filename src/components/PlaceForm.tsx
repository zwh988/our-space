import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { ArrowLeft, Check, MapPin, PenLine, Search } from 'lucide-react'
import type { FoodPlace, FoodPlaceInput } from '../lib/types'
import { cuisineFromType, googlePlacesEnabled, newSessionToken, placeDetails, searchPlaces, type PlaceSuggestion } from '../lib/places'
import { errorMessage } from '../lib/format'
import { useFood } from '../state/Food'
import { Dialog, useOnOpen } from './Dialog'
import { useWhen, WhenPicker } from './WhenPicker'

const BLANK: FoodPlaceInput = { googlePlaceId: null, name: '', cuisine: null, area: null, priceLevel: null, notes: null }

/** Name, cuisine, area, price and notes: the household's own fields. */
function PlaceFields({ value, onChange }: { value: FoodPlaceInput; onChange: Dispatch<SetStateAction<FoodPlaceInput>> }) {
  const food = useFood()
  // Functional update, so two quick changes before a re-render can't overwrite each other.
  const set = (patch: Partial<FoodPlaceInput>) => onChange((prev) => ({ ...prev, ...patch }))
  const cuisines = useMemo(() => [...new Set(food.data.places.map((p) => p.cuisine).filter(Boolean))].sort() as string[], [food.data.places])
  const areas = useMemo(() => [...new Set(food.data.places.map((p) => p.area).filter(Boolean))].sort() as string[], [food.data.places])
  return (
    <div className="place-fields">
      <label className="field">
        <span>Name</span>
        <input value={value.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} required placeholder="Where is it?" />
      </label>
      <div className="field-pair">
        <label className="field">
          <span>Cuisine</span>
          <input value={value.cuisine ?? ''} onChange={(e) => set({ cuisine: e.target.value || null })} maxLength={60} list="food-cuisines" placeholder="e.g. Ramen" />
          <datalist id="food-cuisines">
            {cuisines.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field">
          <span>Area</span>
          <input value={value.area ?? ''} onChange={(e) => set({ area: e.target.value || null })} maxLength={120} list="food-areas" placeholder="Neighbourhood or town" />
          <datalist id="food-areas">
            {areas.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </label>
      </div>
      <div className="field">
        <span>Price</span>
        <div className="segmented price-pick" role="radiogroup" aria-label="Price">
          {[null, 1, 2, 3, 4].map((n) => (
            <button
              key={n ?? 0}
              type="button"
              role="radio"
              aria-checked={value.priceLevel === n}
              className={value.priceLevel === n ? 'on' : ''}
              onClick={() => set({ priceLevel: n })}
              aria-label={n ? `Price level ${n} of 4` : 'Price not set'}
            >
              {n ? '$'.repeat(n) : '–'}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>Notes (optional)</span>
        <textarea value={value.notes ?? ''} onChange={(e) => set({ notes: e.target.value || null })} rows={2} maxLength={2000} placeholder="What to order, who recommended it, book ahead…" />
      </label>
    </div>
  )
}

const clean = (v: FoodPlaceInput): FoodPlaceInput => ({
  ...v,
  name: v.name.trim(),
  cuisine: v.cuisine?.trim() || null,
  area: v.area?.trim() || null,
  notes: v.notes?.trim() || null,
})

/** Search Google Maps (or add by hand), check the details, save. */
export function AddPlaceDialog({ open, onClose, onAdded }: { open: boolean; onClose(): void; onAdded(placeId: string): void }) {
  const food = useFood()
  const [step, setStep] = useState<'search' | 'form'>('search')
  const [query, setQuery] = useState('')
  const [found, setResults] = useState<PlaceSuggestion[]>([])
  const [searching, setSearching] = useState(false)
  const [foundError, setSearchError] = useState<string | null>(null)
  // Results only count while the query is long enough to search.
  const searchable = query.trim().length >= 2
  const results = searchable ? found : []
  const searchError = searchable ? foundError : null
  const [picking, setPicking] = useState<string | null>(null)
  const [form, setForm] = useState<FoodPlaceInput>(BLANK)
  const [address, setAddress] = useState<string | null>(null)
  const [beenAlready, setBeenAlready] = useState(false)
  const [busy, setBusy] = useState(false)
  const when = useWhen()
  const session = useRef(newSessionToken())
  const searchInput = useRef<HTMLInputElement>(null)

  // <dialog> focuses its first button (Close) when it opens; put the cursor in the search box instead.
  useEffect(() => {
    if (open && step === 'search') requestAnimationFrame(() => searchInput.current?.focus())
  }, [open, step])

  useOnOpen(open, () => {
    setStep(googlePlacesEnabled ? 'search' : 'form')
    setQuery('')
    setResults([])
    setSearchError(null)
    setForm(BLANK)
    setAddress(null)
    setBeenAlready(false)
    when.reset()
  })
  useEffect(() => {
    if (open) session.current = newSessionToken()
  }, [open])

  // Search as you type (debounced).
  useEffect(() => {
    if (step !== 'search') return
    const q = query.trim()
    if (q.length < 2) return
    let alive = true
    const t = setTimeout(() => {
      setSearching(true)
      searchPlaces(q, session.current)
        .then((r) => {
          if (!alive) return
          setResults(r)
          setSearchError(null)
        })
        .catch((e) => alive && setSearchError(food.online ? errorMessage(e) : 'Searching Google Maps needs a connection.'))
        .finally(() => alive && setSearching(false))
    }, 300)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [query, step, food.online])

  const pick = async (s: PlaceSuggestion) => {
    const existing = food.placeByGoogleId(s.placeId)
    if (existing) {
      onClose()
      onAdded(existing.id)
      return
    }
    setPicking(s.placeId)
    try {
      const d = await placeDetails(s.placeId, session.current)
      session.current = newSessionToken() // the details call ends this search session
      setForm({ ...BLANK, googlePlaceId: d.placeId, name: d.name, cuisine: cuisineFromType(d.typeLabel), area: d.area, priceLevel: d.priceLevel })
      setAddress(d.address)
    } catch {
      // Details failed: keep what the suggestion told us and let them fill in the rest.
      setForm({ ...BLANK, googlePlaceId: s.placeId, name: s.main })
      setAddress(s.secondary || null)
    } finally {
      setPicking(null)
      setStep('form')
    }
  }

  const byHand = () => {
    setForm({ ...BLANK, name: query.trim() })
    setAddress(null)
    setStep('form')
  }

  const save = async () => {
    setBusy(true)
    const id = await food.addPlace(clean(form))
    if (id && beenAlready) await food.logVisit(id, when.value)
    setBusy(false)
    if (id) {
      onClose()
      onAdded(id)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={step === 'search' || !googlePlacesEnabled ? 'Add a place' : 'Check the details'} className="dialog-place">
      {step === 'search' ? (
        <div className="place-search">
          <label className="searchbar">
            <Search size={20} aria-hidden />
            <input
              ref={searchInput}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Google Maps"
              aria-label="Search Google Maps for a place"
              enterKeyHint="search"
            />
          </label>
          {searchError && <p className="form-error">{searchError}</p>}
          {searching && results.length === 0 && <p className="muted small">Searching…</p>}
          {results.length > 0 && (
            <ul className="suggestions">
              {results.map((s) => {
                const onList = !!food.placeByGoogleId(s.placeId)
                return (
                  <li key={s.placeId}>
                    <button className="suggestion" onClick={() => void pick(s)} disabled={!!picking}>
                      <MapPin size={18} aria-hidden />
                      <span className="suggestion-text">
                        <strong>{s.main}</strong>
                        {s.secondary && <small>{s.secondary}</small>}
                      </span>
                      {onList ? (
                        <span className="flag flag-list">
                          <Check size={14} aria-hidden /> On your list
                        </span>
                      ) : picking === s.placeId ? (
                        <span className="muted small">Loading…</span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {query.trim().length >= 2 && !searching && results.length === 0 && !searchError && <p className="muted small">No matches on Google Maps.</p>}
          <p className="google-credit">Search results from Google Maps</p>
          <div className="row-end">
            <button className="btn ghost" onClick={byHand}>
              <PenLine size={18} aria-hidden /> Not on Google? Add by hand
            </button>
          </div>
        </div>
      ) : (
        <div className="place-form">
          {form.googlePlaceId ? (
            <p className="linked-place">
              <MapPin size={16} aria-hidden /> Linked to Google Maps{address ? ` · ${address}` : ''}
            </p>
          ) : googlePlacesEnabled ? (
            <p className="muted small">Added by hand: no Google Maps details or photos, but everything else works.</p>
          ) : null}
          <PlaceFields value={form} onChange={setForm} />
          <label className="check-row">
            <input type="checkbox" checked={beenAlready} onChange={(e) => setBeenAlready(e.target.checked)} />
            <span>We’ve already been here</span>
          </label>
          {beenAlready && <WhenPicker w={when} label="Visited on" />}
          <div className="row-end">
            {googlePlacesEnabled ? (
              <button className="btn ghost" onClick={() => setStep('search')} disabled={busy}>
                <ArrowLeft size={18} aria-hidden /> Back
              </button>
            ) : (
              <button className="btn ghost" onClick={onClose} disabled={busy}>
                Cancel
              </button>
            )}
            <button className="btn primary" onClick={() => void save()} disabled={busy || !form.name.trim() || !when.valid || !food.online}>
              {busy ? 'Saving…' : beenAlready ? 'Save to Visited' : 'Save to To try'}
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

export function EditPlaceDialog({ open, onClose, place }: { open: boolean; onClose(): void; place: FoodPlace }) {
  const food = useFood()
  const [form, setForm] = useState<FoodPlaceInput>(place)
  const [busy, setBusy] = useState(false)
  useOnOpen(open, () => setForm(place))
  return (
    <Dialog open={open} onClose={onClose} title="Edit place" className="dialog-place">
      <div className="place-form">
        <PlaceFields value={form} onChange={setForm} />
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy || !form.name.trim() || !food.online}
            onClick={async () => {
              setBusy(true)
              const ok = await food.updatePlace(place.id, clean(form))
              setBusy(false)
              if (ok) onClose()
            }}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
