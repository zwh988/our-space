import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BookmarkCheck, BookmarkPlus, Eye, Search, X } from 'lucide-react'
import type { MediaKind, MovieMeta } from '../lib/types'
import { searchTitles, titleDetails, tmdbSource } from '../lib/tmdb'
import { KIND, yearsLabel } from '../lib/media'
import { errorMessage } from '../lib/format'
import { useQueryState } from '../state/useParams'
import { useCollection } from '../state/Collection'
import { Poster } from '../components/Poster'
import { EmptyState } from '../components/EmptyState'
import { CloudArt, Loading, SearchArt } from '../components/Illustrations'

const KINDS: MediaKind[] = ['movie', 'tv']
const ONE: Record<MediaKind, string> = { movie: 'Movie', tv: 'Series' }

/**
 * The Watch tab's search box, shown above every view. Typing (debounced) sets `?q=`, which swaps
 * the tab's content for results from movies and series together. `?search=1` focuses it (links from Home etc.).
 */
export function WatchSearchBar() {
  const [q, setQ] = useQueryState('q')
  const [focusAsked, setFocusAsked] = useQueryState('search')
  const [input, setInput] = useState(q)
  const box = useRef<HTMLInputElement>(null)

  const setQRef = useRef(setQ)
  useEffect(() => {
    setQRef.current = setQ
  }, [setQ])
  useEffect(() => {
    const t = setTimeout(() => setQRef.current(input.trim()), 350)
    return () => clearTimeout(t)
  }, [input])

  // The URL changed from outside (link, back button): show it in the box.
  const [shownQ, setShownQ] = useState(q)
  if (q !== shownQ) {
    setShownQ(q)
    if (input.trim() !== q) setInput(q)
  }

  useEffect(() => {
    if (!focusAsked) return
    box.current?.focus()
    setFocusAsked('')
  }, [focusAsked, setFocusAsked])

  return (
    <form className="searchbar watch-search" role="search" onSubmit={(e) => (e.preventDefault(), setQ(input.trim()))}>
      <Search size={20} aria-hidden />
      <input
        ref={box}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        placeholder="Search movies and series to add…"
        aria-label="Search movies and series"
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      {input && (
        <button type="button" className="icon-btn small" aria-label="Clear search" onClick={() => (setInput(''), setQ(''))}>
          <X size={18} />
        </button>
      )}
    </form>
  )
}

interface Found {
  key: string
  results: MovieMeta[]
  page: number
  totalPages: number
}

/** Results for `?q=` from both movies and series, each with its own add button. */
export function WatchSearchResults({ q }: { q: string }) {
  const { online } = useCollection()
  const [retry, setRetry] = useState(0)
  const [found, setFound] = useState<Partial<Record<MediaKind, Found>>>({})
  const [failed, setFailed] = useState<Partial<Record<MediaKind, { key: string; message: string }>>>({})
  const [loadingMore, setLoadingMore] = useState<MediaKind | null>(null)
  const keyFor = (k: MediaKind) => `${k}|${retry}|${q}`

  useEffect(() => {
    let alive = true
    for (const k of KINDS) {
      const key = `${k}|${retry}|${q}`
      searchTitles(k, q, 1)
        .then((r) => alive && setFound((f) => ({ ...f, [k]: { key, results: r.results, page: 1, totalPages: r.totalPages } })))
        .catch((e) => alive && setFailed((f) => ({ ...f, [k]: { key, message: errorMessage(e) } })))
    }
    return () => {
      alive = false
    }
  }, [q, retry])

  const current = (k: MediaKind) => (found[k]?.key === keyFor(k) ? found[k]! : null)
  const errorOf = (k: MediaKind) => (failed[k]?.key === keyFor(k) ? failed[k]!.message : null)
  const settled = KINDS.every((k) => current(k) || errorOf(k))
  const total = KINDS.reduce((n, k) => n + (current(k)?.results.length ?? 0), 0)

  const loadMore = async (k: MediaKind) => {
    const cur = current(k)
    if (!cur) return
    setLoadingMore(k)
    try {
      const r = await searchTitles(k, q, cur.page + 1)
      setFound((f) => {
        const prev = f[k]
        if (!prev || prev.key !== cur.key) return f
        const fresh = r.results.filter((m) => !prev.results.some((p) => p.tmdbId === m.tmdbId))
        return { ...f, [k]: { ...prev, page: r.page, results: [...prev.results, ...fresh] } }
      })
    } catch (e) {
      setFailed((f) => ({ ...f, [k]: { key: cur.key, message: errorMessage(e) } }))
    } finally {
      setLoadingMore(null)
    }
  }

  if (!online) {
    return (
      <EmptyState art={<CloudArt />} title="Search needs a connection">
        Your saved watchlist and history still work offline.
      </EmptyState>
    )
  }
  if (KINDS.every((k) => errorOf(k))) {
    return (
      <EmptyState art={<CloudArt label="Search failed" />} title="Search isn’t working right now" action={<button className="btn" onClick={() => setRetry((n) => n + 1)}>Try again</button>}>
        {errorOf('movie')}. Your saved movies and series aren’t affected.
      </EmptyState>
    )
  }
  if (!settled && total === 0) return <Loading label="Searching" />
  if (settled && total === 0) {
    return (
      <EmptyState art={<SearchArt />} title={`Nothing found for “${q}”`}>
        Check the spelling, or try the original title or fewer words.
      </EmptyState>
    )
  }

  return (
    <section className="watch-results" aria-label={`Results for ${q}`}>
      {tmdbSource() === 'demo' && <p className="muted small">Demo mode searches a small built-in list.</p>}
      {KINDS.map((k) => {
        const cur = current(k)
        if (!cur?.results.length) return null
        return (
          <div key={k} className="watch-results-group">
            <h2 className="section-title">
              {KIND[k].name} <span className="muted small">{cur.results.length}{cur.page < cur.totalPages ? '+' : ''}</span>
            </h2>
            <ul className="movie-list">
              {cur.results.map((m) => (
                <ResultRow key={m.tmdbId} meta={m} />
              ))}
            </ul>
            {cur.page < cur.totalPages && (
              <div className="row-center">
                <button className="btn" onClick={() => loadMore(k)} disabled={loadingMore === k}>
                  {loadingMore === k ? 'Loading…' : `More ${KIND[k].many}`}
                </button>
              </div>
            )}
          </div>
        )
      })}
      <p className="tmdb-credit small">Movie and TV data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
  )
}

function ResultRow({ meta }: { meta: MovieMeta }) {
  const c = useCollection()
  const nav = useNavigate()
  const loc = useLocation()
  const [busy, setBusy] = useState(false)
  const stored = c.movieByTmdb(meta.tmdbId, meta.kind)
  const onList = stored ? !!c.watchlistEntry(stored.id) : false
  const watched = stored ? c.watchedRecords(stored.id).length > 0 : false
  const K = KIND[meta.kind]

  // Open the detail in the matching half of Watch (a series result opens under /series), keeping the search.
  const openDetail = () => {
    const tab = loc.pathname.split('/')[2] || 'watchlist'
    const params = new URLSearchParams(loc.search)
    params.set('m', String(meta.tmdbId))
    nav(`/${K.path}/${tab}?${params}`)
  }

  const add = async () => {
    setBusy(true)
    try {
      // Save full details (genres, runtime, seasons) so filters work; fall back to the search result.
      const full = await titleDetails(meta.kind, meta.tmdbId).catch(() => meta)
      await c.addToWatchlist(full)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="search-result">
      <button className="movie-row" onClick={openDetail} aria-label={`${meta.title}, ${ONE[meta.kind]}. Open details`}>
        <span className="movie-row-poster">
          <Poster path={meta.posterPath} title={meta.title} size="w185" />
        </span>
        <span className="movie-row-main">
          <strong>{meta.title}</strong>
          <span className="muted">
            <span className={`kind-tag kind-${meta.kind}`}>{ONE[meta.kind]}</span> {yearsLabel(meta) ?? ''}
          </span>
        </span>
      </button>
      {watched ? (
        <span className="result-state" title={K.watched}>
          <Eye size={16} aria-hidden /> {K.watched}
        </span>
      ) : onList ? (
        <span className="result-state">
          <BookmarkCheck size={16} aria-hidden /> On watchlist
        </span>
      ) : (
        <button className="btn small primary result-add" disabled={busy || !c.online} onClick={add} aria-label={`Add ${meta.title} to the watchlist`}>
          <BookmarkPlus size={16} aria-hidden /> {busy ? 'Adding…' : 'Add'}
        </button>
      )}
    </li>
  )
}
