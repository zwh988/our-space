import { useMemo, useState } from 'react'
import { Dices, LayoutGrid, List, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Movie } from '../lib/types'
import { formatDate, formatRuntime } from '../lib/format'
import { useCollection } from '../state/Collection'
import { useSession } from '../state/Session'
import { useKind, useMovieDetail, useQueryState } from '../state/useParams'
import { KIND, seasonsLabel, yearsLabel } from '../lib/media'
import { MovieCard } from '../components/MovieCard'
import { Poster } from '../components/Poster'
import { PixelAvatar } from '../components/PixelAvatar'
import { EmptyState } from '../components/EmptyState'
import { Loading, PopcornArt } from '../components/Illustrations'
import { RandomPicker } from '../components/RandomPicker'

const SORTS = {
  'added-new': 'Newest added',
  'added-old': 'Oldest added',
  title: 'Title A–Z',
  'year-new': 'Newest release',
  'year-old': 'Oldest release',
  short: 'Shortest first',
} as const
type SortKey = keyof typeof SORTS
// Series have no single running time; "shortest" means fewest episodes instead.
const SORT_LABEL = (k: SortKey, isTv: boolean) => (k === 'short' && isTv ? 'Fewest episodes' : k.startsWith('year') && isTv ? SORTS[k].replace('release', 'first') : SORTS[k])

const LENGTHS = { any: 'Any length', '100': 'Under 1h40', '120': 'Under 2h', '150': 'Under 2h30' } as const

export function Watchlist() {
  const kind = useKind()
  const K = KIND[kind]
  const isTv = kind === 'tv'
  const c = useCollection()
  const { me, partner, memberById, user } = useSession()
  const { open } = useMovieDetail()
  const [sort, setSort] = useQueryState('sort', 'added-new')
  const [genre, setGenre] = useQueryState('genre')
  const [who, setWho] = useQueryState('by')
  const [len, setLen] = useQueryState('len', 'any')
  const [view, setViewState] = useState<'grid' | 'list'>(() => (localStorage.getItem('our-space-view') as 'grid' | 'list') || 'grid')
  const [showFilters, setShowFilters] = useState(false)
  const [picker, setPicker] = useState(false)

  const setView = (v: 'grid' | 'list') => {
    setViewState(v)
    localStorage.setItem('our-space-view', v)
  }

  const items = useMemo(
    () =>
      c.data.watchlist
        .map((e) => ({ e, m: c.movie(e.movieId) }))
        .filter((x): x is { e: typeof x.e; m: Movie } => !!x.m && x.m.kind === kind),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the context lookups used here are derived from the data listed; the context object itself is new on every render
    [c.data, kind],
  )
  const genres = useMemo(() => [...new Set(items.flatMap((x) => x.m.genres))].sort(), [items])

  const filtered = useMemo(() => {
    const out = items.filter(
      ({ e, m }) =>
        (!genre || m.genres.includes(genre)) &&
        (!who || e.addedBy === who) &&
        (isTv || len === 'any' || (m.runtime != null && m.runtime < Number(len))),
    )
    const s = sort as SortKey
    out.sort((a, b) => {
      switch (s) {
        case 'added-old':
          return a.e.addedAt.localeCompare(b.e.addedAt)
        case 'title':
          return a.m.title.localeCompare(b.m.title)
        case 'year-new':
          return (b.m.releaseYear ?? 0) - (a.m.releaseYear ?? 0)
        case 'year-old':
          return (a.m.releaseYear ?? 9999) - (b.m.releaseYear ?? 9999)
        case 'short':
          return isTv ? (a.m.episodeCount ?? 9999) - (b.m.episodeCount ?? 9999) : (a.m.runtime ?? 9999) - (b.m.runtime ?? 9999)
        default:
          return b.e.addedAt.localeCompare(a.e.addedAt)
      }
    })
    return out
  }, [items, genre, who, len, sort, isTv])

  const activeFilters = [genre, who, !isTv && len !== 'any' ? len : ''].filter(Boolean).length

  if (!c.loaded) return <Loading label="Loading watchlist" />

  if (items.length === 0) {
    return (
      <EmptyState
        art={<PopcornArt />}
        title="The watchlist is empty"
        action={
          <Link to={`/${K.path}/watchlist?search=1`} className="btn primary">
            Find something to watch
          </Link>
        }
      >
        Anything either of you adds shows up here for both.
      </EmptyState>
    )
  }

  return (
    <section>
      <div className="toolbar">
        <button className="btn picker-btn" onClick={() => setPicker(true)}>
          <Dices size={18} aria-hidden /> Pick for us
        </button>
        <span className="spacer" />
        <label className="select-wrap">
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {(Object.keys(SORTS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL(k, isTv)}
              </option>
            ))}
          </select>
        </label>
        <button className={`btn icon-text ${showFilters || activeFilters ? 'on' : ''}`} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
          <SlidersHorizontal size={18} aria-hidden /> <span className="hide-compact">Filters</span>
          {activeFilters > 0 && <span className="count">{activeFilters}</span>}
        </button>
        <div className="segmented small" role="group" aria-label="View">
          <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')} aria-label="Poster grid" aria-pressed={view === 'grid'}>
            <LayoutGrid size={18} />
          </button>
          <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')} aria-label="List" aria-pressed={view === 'list'}>
            <List size={18} />
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="filters">
          <label className="field inline">
            <span>Genre</span>
            <select value={genre} onChange={(e) => setGenre(e.target.value)}>
              <option value="">All genres</option>
              {genres.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label className="field inline">
            <span>Added by</span>
            <select value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Either of us</option>
              {me && <option value={me.userId}>Me ({me.displayName})</option>}
              {partner && <option value={partner.userId}>{partner.displayName}</option>}
            </select>
          </label>
          {!isTv && <label className="field inline">
            <span>Length</span>
            <select value={len} onChange={(e) => setLen(e.target.value)}>
              {Object.entries(LENGTHS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>}
          {activeFilters > 0 && (
            <button
              className="btn ghost small"
              onClick={() => {
                setGenre('')
                setWho('')
                setLen('any')
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      <p className="result-count">
        {filtered.length === items.length ? `${items.length} ${countWord(items.length, K)}` : `${filtered.length} of ${items.length} ${K.many}`}
      </p>

      {filtered.length === 0 ? (
        <EmptyState art={<PopcornArt />} title={`No ${K.many} match these filters`} />
      ) : view === 'grid' ? (
        <div className="poster-grid">
          {filtered.map(({ m }) => (
            <MovieCard key={m.id} meta={m} onOpen={() => open(m.tmdbId)} />
          ))}
        </div>
      ) : (
        <ul className="movie-list">
          {filtered.map(({ e, m }) => {
            const by = memberById(e.addedBy)
            return (
              <li key={e.id}>
                <button className="movie-row" onClick={() => open(m.tmdbId)}>
                  <span className="movie-row-poster">
                    <Poster path={m.posterPath} title={m.title} size="w185" />
                  </span>
                  <span className="movie-row-main">
                    <strong>{m.title}</strong>
                    <span className="muted">{[yearsLabel(m), isTv ? seasonsLabel(m) : formatRuntime(m.runtime), m.genres.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="movie-row-side">
                    {by && <PixelAvatar avatar={by.avatar} size={24} title={`Added by ${by.displayName}${by.userId === user?.id ? ' (you)' : ''}`} />}
                    <span className="muted small">{formatDate(e.addedAt, { day: 'numeric', month: 'short' })}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <RandomPicker
        open={picker}
        onClose={() => setPicker(false)}
        movies={filtered.map((x) => x.m)}
        onOpenMovie={open}
        scopeNote={activeFilters ? `Picking from ${filtered.length} filtered ${K.many}` : `Picking from all ${filtered.length} ${K.many} on the watchlist`}
      />
    </section>
  )
}

const countWord = (n: number, K: (typeof KIND)[keyof typeof KIND]) => (n === 1 ? K.one : K.many)
