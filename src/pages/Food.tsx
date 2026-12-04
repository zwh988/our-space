import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Bookmark, CalendarCheck, Dices, Plus, SlidersHorizontal } from 'lucide-react'
import type { FoodPlace, FoodVisit } from '../lib/types'
import { TIER_ORDER } from '../lib/tiers'
import { compareWatchedDesc, formatDate } from '../lib/format'
import { useFood } from '../state/Food'
import { useSession } from '../state/Session'
import { usePlaceDetail, useQueryState } from '../state/useParams'
import { FoodDetail } from '../components/FoodDetail'
import { AddPlaceDialog } from '../components/PlaceForm'
import { PlaceThumb, priceLabel } from '../components/FoodBits'
import { NoTier, TierBadge } from '../components/TierBadge'
import { PixelAvatar } from '../components/PixelAvatar'
import { EmptyState } from '../components/EmptyState'
import { Dialog } from '../components/Dialog'
import { BowlArt, DiceArt, Loading } from '../components/Illustrations'
import { Sparkle } from '../components/Decor'

/** Explore → Food places: To try / Visited, with the place detail beside (or over) the list. */
export function FoodLayout() {
  const food = useFood()
  const { placeId, open, close } = usePlaceDetail()
  const [adding, setAdding] = useState(false)
  const visited = new Set(food.data.visits.map((v) => v.placeId))
  const toTry = food.data.places.filter((p) => !visited.has(p.id)).length
  return (
    <div className={`movies food ${placeId ? 'has-detail' : ''}`}>
      <div className="movies-list">
        <header className="movies-head">
          <div className="movies-head-text">
            <h1>Food places</h1>
            <p className="page-lead">Places to try, and how the ones you tried went.</p>
          </div>
          <div className="movies-head-art">
            <BowlArt />
          </div>
        </header>
        <div className="food-subnav-row">
          <nav className="subnav" aria-label="Food places">
            <NavLink to="/explore/food/to-try" className="subnav-item">
              <Bookmark size={18} aria-hidden /> To try <span className="count">{toTry}</span>
            </NavLink>
            <NavLink to="/explore/food/visited" className="subnav-item">
              <CalendarCheck size={18} aria-hidden /> Visited <span className="count">{visited.size}</span>
            </NavLink>
          </nav>
          <button className="btn primary add-place-btn" onClick={() => setAdding(true)} disabled={!food.online}>
            <Plus size={18} aria-hidden /> Add a place
          </button>
        </div>
        <Outlet />
      </div>
      {placeId && (
        <div className="detail-host">
          <FoodDetail key={placeId} placeId={placeId} onClose={close} />
        </div>
      )}
      <AddPlaceDialog open={adding} onClose={() => setAdding(false)} onAdded={open} />
    </div>
  )
}

const TO_TRY_SORTS = { new: 'Newest added', old: 'Oldest added', name: 'Name A–Z', cheap: 'Cheapest first' } as const
const VISITED_SORTS = { recent: 'Last visit', name: 'Name A–Z', mine: 'My tier', partner: 'Partner’s tier' } as const

interface Row {
  p: FoodPlace
  visits: FoodVisit[]
}

export function FoodList({ tab }: { tab: 'to-try' | 'visited' }) {
  const food = useFood()
  const { me, partner, memberById, user } = useSession()
  const { open } = usePlaceDetail()
  const isVisited = tab === 'visited'
  const sorts: Record<string, string> = isVisited ? VISITED_SORTS : TO_TRY_SORTS
  const [sort, setSort] = useQueryState('sort', isVisited ? 'recent' : 'new')
  const [cuisine, setCuisine] = useQueryState('cuisine')
  const [area, setArea] = useQueryState('area')
  const [price, setPrice] = useQueryState('price')
  const [who, setWho] = useQueryState('by')
  const [needs, setNeeds] = useQueryState('needs')
  const [showFilters, setShowFilters] = useState(false)
  const [picker, setPicker] = useState(false)

  const rows: Row[] = useMemo(
    () => food.data.places.map((p) => ({ p, visits: food.visits(p.id) })).filter((r) => (r.visits.length > 0) === isVisited),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [food.data, isVisited],
  )
  const cuisines = useMemo(() => [...new Set(rows.map((r) => r.p.cuisine).filter(Boolean))].sort() as string[], [rows])
  const areas = useMemo(() => [...new Set(rows.map((r) => r.p.area).filter(Boolean))].sort() as string[], [rows])
  const myTier = (id: string) => food.ratings(id).find((r) => r.userId === user?.id)?.tier
  const partnerTier = (id: string) => (partner ? food.ratings(id).find((r) => r.userId === partner.userId)?.tier : undefined)

  const filtered = useMemo(() => {
    const out = rows.filter(
      ({ p }) =>
        (!cuisine || p.cuisine === cuisine) &&
        (!area || p.area === area) &&
        (!price || (p.priceLevel != null && p.priceLevel <= Number(price))) &&
        (!who || p.addedBy === who) &&
        (!needs || !myTier(p.id)),
    )
    // Tiers sort by their order (S first); unrated last. They are never turned into numbers to average.
    const byTier = (t?: string) => (t ? TIER_ORDER[t as keyof typeof TIER_ORDER] : 99)
    out.sort((a, b) => {
      switch (sort) {
        case 'old':
          return a.p.createdAt.localeCompare(b.p.createdAt)
        case 'name':
          return a.p.name.localeCompare(b.p.name)
        case 'cheap':
          return (a.p.priceLevel ?? 9) - (b.p.priceLevel ?? 9) || a.p.name.localeCompare(b.p.name)
        case 'recent':
          return compareWatchedDesc(a.visits[0]?.visitedOn ?? null, b.visits[0]?.visitedOn ?? null) || b.visits[0].createdAt.localeCompare(a.visits[0].createdAt)
        case 'mine':
          return byTier(myTier(a.p.id)) - byTier(myTier(b.p.id)) || a.p.name.localeCompare(b.p.name)
        case 'partner':
          return byTier(partnerTier(a.p.id)) - byTier(partnerTier(b.p.id)) || a.p.name.localeCompare(b.p.name)
        default:
          return b.p.createdAt.localeCompare(a.p.createdAt)
      }
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, cuisine, area, price, who, needs, sort, food.data])

  const activeFilters = [cuisine, area, price, who, needs].filter(Boolean).length
  const clearFilters = () => {
    setCuisine('')
    setArea('')
    setPrice('')
    setWho('')
    setNeeds('')
  }

  if (!food.loaded) return <Loading label="Loading places" />

  if (rows.length === 0) {
    return isVisited ? (
      <EmptyState art={<BowlArt />} title="Nowhere visited yet">
        When you’ve been somewhere, tap “We went here” on it, or add a place you’ve already been.
      </EmptyState>
    ) : (
      <EmptyState art={<BowlArt />} title="No places to try yet">
        Search Google Maps for a place either of you wants to try. It shows up here for both of you.
      </EmptyState>
    )
  }

  return (
    <section>
      <div className="toolbar">
        <button className="btn picker-btn" onClick={() => setPicker(true)}>
          <Dices size={18} aria-hidden /> {isVisited ? 'Pick a favourite' : 'Where should we eat?'}
        </button>
        <span className="spacer" />
        <label className="select-wrap">
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(sorts)
              .filter(([k]) => k !== 'partner' || partner)
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </label>
        <button className={`btn icon-text ${showFilters || activeFilters ? 'on' : ''}`} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
          <SlidersHorizontal size={18} aria-hidden /> <span className="hide-compact">Filters</span>
          {activeFilters > 0 && <span className="count">{activeFilters}</span>}
        </button>
      </div>

      {showFilters && (
        <div className="filters">
          <label className="field inline">
            <span>Cuisine</span>
            <select value={cuisine} onChange={(e) => setCuisine(e.target.value)}>
              <option value="">Any cuisine</option>
              {cuisines.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field inline">
            <span>Area</span>
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Anywhere</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="field inline">
            <span>Price</span>
            <select value={price} onChange={(e) => setPrice(e.target.value)}>
              <option value="">Any price</option>
              <option value="1">$ only</option>
              <option value="2">Up to $$</option>
              <option value="3">Up to $$$</option>
            </select>
          </label>
          {isVisited ? (
            <label className="check-row">
              <input type="checkbox" checked={!!needs} onChange={(e) => setNeeds(e.target.checked ? '1' : '')} />
              <span>Needs my rating</span>
            </label>
          ) : (
            <label className="field inline">
              <span>Added by</span>
              <select value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">Either of us</option>
                {me && <option value={me.userId}>Me ({me.displayName})</option>}
                {partner && <option value={partner.userId}>{partner.displayName}</option>}
              </select>
            </label>
          )}
          {activeFilters > 0 && (
            <button className="btn ghost small" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      <p className="result-count">
        {filtered.length === rows.length ? `${rows.length} ${rows.length === 1 ? 'place' : 'places'}` : `${filtered.length} of ${rows.length} places`}
      </p>

      {filtered.length === 0 ? (
        <EmptyState art={<BowlArt />} title="No places match these filters" />
      ) : (
        <ul className="movie-list place-list">
          {filtered.map(({ p, visits }) => {
            const ratings = food.ratings(p.id)
            const mine = ratings.find((r) => r.userId === user?.id)
            const photo = mine?.photos[0] ?? ratings.find((r) => r.photos.length)?.photos[0]
            const by = memberById(p.addedBy)
            const mt = myTier(p.id)
            const pt = partnerTier(p.id)
            return (
              <li key={p.id}>
                <button className="movie-row place-row" onClick={() => open(p.id)}>
                  <PlaceThumb photo={photo} name={p.name} />
                  <span className="movie-row-main">
                    <strong>{p.name}</strong>
                    <span className="muted">{[p.cuisine, p.area, priceLabel(p.priceLevel)].filter(Boolean).join(' · ') || (p.googlePlaceId ? 'On Google Maps' : 'Added by hand')}</span>
                  </span>
                  <span className="movie-row-side">
                    {isVisited ? (
                      <>
                        <span className="place-tiers" aria-label={`You: ${mt ?? 'not rated'}${partner ? `, ${partner.displayName}: ${pt ?? 'not rated'}` : ''}`}>
                          {mt ? <TierBadge tier={mt} size="sm" /> : <NoTier size="sm" />}
                          {partner && (pt ? <TierBadge tier={pt} size="sm" /> : <NoTier size="sm" />)}
                        </span>
                        <span className="muted small">{visits[0].visitedOn ? formatDate(visits[0].visitedOn, { day: 'numeric', month: 'short' }) : visits.length > 1 ? `${visits.length}×` : ''}</span>
                      </>
                    ) : (
                      <>
                        {by && <PixelAvatar avatar={by.avatar} size={24} title={`Added by ${by.displayName}${by.userId === user?.id ? ' (you)' : ''}`} />}
                        <span className="muted small">{formatDate(p.createdAt, { day: 'numeric', month: 'short' })}</span>
                      </>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <FoodPicker
        open={picker}
        onClose={() => setPicker(false)}
        places={filtered.map((r) => r.p)}
        onOpenPlace={open}
        title={isVisited ? 'Which favourite tonight?' : 'Where should we eat?'}
        scopeNote={activeFilters ? `Picking from ${filtered.length} filtered places` : `Picking from all ${filtered.length} places`}
      />
    </section>
  )
}

/** Shuffles through the given places and lands on one. */
function FoodPicker({ open, onClose, places, onOpenPlace, title, scopeNote }: {
  open: boolean
  onClose(): void
  places: FoodPlace[]
  onOpenPlace(id: string): void
  title: string
  scopeNote: string
}) {
  const [current, setCurrent] = useState<FoodPlace | null>(null)
  const [spinning, setSpinning] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const last = useRef<string | null>(null)

  const spin = () => {
    if (places.length === 0) return
    clearTimeout(timer.current)
    const pool = places.length > 1 ? places.filter((p) => p.id !== last.current) : places
    const final = pool[Math.floor(Math.random() * pool.length)]
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || places.length === 1) {
      setCurrent(final)
      last.current = final.id
      return
    }
    setSpinning(true)
    let step = 0
    const tick = () => {
      step++
      if (step >= 14) {
        setCurrent(final)
        last.current = final.id
        setSpinning(false)
        return
      }
      setCurrent(places[Math.floor(Math.random() * places.length)])
      timer.current = setTimeout(tick, 50 + step * 12)
    }
    tick()
  }

  useEffect(() => {
    if (open) spin()
    else {
      clearTimeout(timer.current)
      setSpinning(false)
    }
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return (
    <Dialog open={open} onClose={onClose} title={title} className="dialog-picker">
      {places.length === 0 ? (
        <div className="empty-state">
          <div className="empty-art">
            <DiceArt />
          </div>
          <p>Nothing to pick from — add a place or loosen the filters.</p>
        </div>
      ) : (
        <div className="picker">
          <p className="picker-scope">{scopeNote}</p>
          <div className={`picker-stage food-picker-stage ${spinning ? 'spinning' : 'landed'}`} aria-live="polite">
            {current && (
              <div className="food-picker-card">
                {!spinning && <Sparkle className="picker-spark a" size={26} />}
                <strong>{current.name}</strong>
                <span>{[current.cuisine, current.area, priceLabel(current.priceLevel)].filter(Boolean).join(' · ')}</span>
              </div>
            )}
          </div>
          <div className="row-center">
            <button className="btn" onClick={spin} disabled={spinning}>
              <Dices size={18} aria-hidden /> Pick again
            </button>
            <button
              className="btn primary"
              disabled={spinning || !current}
              onClick={() => {
                if (current) {
                  onClose()
                  onOpenPlace(current.id)
                }
              }}
            >
              Let’s go here
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
