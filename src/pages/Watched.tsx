import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { History } from 'lucide-react'
import type { Movie, Rating } from '../lib/types'
import { TIERS, compareTiers } from '../lib/tiers'
import { compareWatchedDesc, formatDate, laterWatch, monthKey, monthLabel } from '../lib/format'
import { useCollection } from '../state/Collection'
import { useSession } from '../state/Session'
import { useKind, useMovieDetail, useQueryState } from '../state/useParams'
import { KIND } from '../lib/media'
import { MovieCard } from '../components/MovieCard'
import { EmptyState } from '../components/EmptyState'
import { Loading, TicketArt } from '../components/Illustrations'

interface Row {
  m: Movie
  last: string | null
  count: number
  ratings: Rating[]
}

export function Watched() {
  const kind = useKind()
  const K = KIND[kind]
  const c = useCollection()
  const { user, partner } = useSession()
  const { open } = useMovieDetail()
  const [sort, setSort] = useQueryState('sort', 'recent')
  const [tier, setTier] = useQueryState('tier')
  const [unrated, setUnrated] = useQueryState('unrated')

  const rows = useMemo(() => {
    const by = new Map<string, Row>()
    for (const w of c.data.watched) {
      const m = c.movie(w.movieId)
      if (!m || m.kind !== kind) continue
      const r = by.get(m.id)
      if (!r) by.set(m.id, { m, last: w.watchedOn, count: 1, ratings: c.ratings(m.id) })
      else {
        r.count++
        r.last = laterWatch(r.last, w.watchedOn)
      }
    }
    return [...by.values()]
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the context lookups used here are derived from the data listed; the context object itself is new on every render
  }, [c.data, kind])

  const filtered = useMemo(() => {
    const mine = (r: Row) => r.ratings.find((x) => x.userId === user?.id)?.tier
    const theirs = (r: Row) => r.ratings.find((x) => x.userId === partner?.userId)?.tier
    const out = rows.filter((r) => (!tier || r.ratings.some((x) => x.tier === tier)) && (!unrated || !mine(r)))
    out.sort((a, b) => {
      switch (sort) {
        case 'title':
          return a.m.title.localeCompare(b.m.title)
        case 'mine':
          return compareTiers(mine(a), mine(b)) || compareWatchedDesc(a.last, b.last)
        case 'partner':
          return compareTiers(theirs(a), theirs(b)) || compareWatchedDesc(a.last, b.last)
        case 'oldest':
          // oldest known date first; undated viewings stay at the end
          return a.last === null || b.last === null ? compareWatchedDesc(a.last, b.last) : a.last.localeCompare(b.last)
        default:
          return compareWatchedDesc(a.last, b.last)
      }
    })
    return out
  }, [rows, tier, unrated, sort, user, partner])

  if (!c.loaded) return <Loading label="Loading history" />

  if (rows.length === 0) {
    return (
      <EmptyState
        art={<TicketArt />}
        title={kind === 'tv' ? 'No series finished yet' : 'No movies watched yet'}
        action={
          <Link to={`/${K.path}/watched?log=1&search=1`} className="btn primary">
            <History size={18} aria-hidden /> {kind === 'tv' ? 'Log series you’ve finished' : 'Log movies you’ve seen'}
          </Link>
        }
      >
        {kind === 'tv'
          ? 'Mark series as finished — including ones you finished before using the app — and they land here with the date and both of your ratings.'
          : 'Mark movies as watched — including ones you saw before using the app — and they land here with the date and both of your ratings.'}
      </EmptyState>
    )
  }

  const grouped = sort === 'recent' || sort === 'oldest'
  const groups: [string, Row[]][] = []
  if (grouped) {
    for (const r of filtered) {
      const k = r.last ? monthKey(r.last) : 'unknown'
      const g = groups.find((x) => x[0] === k)
      if (g) g[1].push(r)
      else groups.push([k, [r]])
    }
  }
  const card = (r: Row) => (
    <MovieCard
      key={r.m.id}
      meta={r.m}
      onOpen={() => open(r.m.tmdbId)}
      caption={`${r.last ? formatDate(r.last, { day: 'numeric', month: 'short' }) : 'No date'}${r.count > 1 ? ` · ${r.count}×` : ''}`}
    />
  )

  return (
    <section>
      <div className="toolbar">
        <Link to={`/${K.path}/watched?log=1&search=1`} className="btn picker-btn">
          <History size={18} aria-hidden /> {K.logPast}
        </Link>
        <label className="select-wrap">
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recent">Latest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
            <option value="mine">My tier</option>
            {partner && <option value="partner">{partner.displayName}’s tier</option>}
          </select>
        </label>
        <label className="select-wrap">
          <span className="sr-only">Tier</span>
          <select value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="">Any tier</option>
            {TIERS.map((t) => (
              <option key={t.tier} value={t.tier}>
                Rated {t.tier} by either of us
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={!!unrated} onChange={(e) => setUnrated(e.target.checked ? '1' : '')} />
          <span>Needs my rating</span>
        </label>
      </div>
      <p className="result-count">
        {filtered.length === rows.length ? `${rows.length} ${rows.length === 1 ? K.one : K.many} ${K.watchedVerb}` : `${filtered.length} of ${rows.length} ${K.many}`}
      </p>
      {filtered.length === 0 ? (
        <EmptyState art={<TicketArt />} title={unrated ? 'You’ve rated everything — nice!' : 'Nothing matches'} />
      ) : grouped ? (
        groups.map(([k, list]) => (
          <div key={k} className="month-group">
            <h2 className="month-title">{k === 'unknown' ? 'Date not recorded' : monthLabel(k)}</h2>
            <div className="poster-grid">{list.map(card)}</div>
          </div>
        ))
      ) : (
        <div className="poster-grid">{filtered.map(card)}</div>
      )}
    </section>
  )
}
