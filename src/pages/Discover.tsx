import { useEffect, useRef, useState } from 'react'
import { History, Search, X } from 'lucide-react'
import type { MovieMeta } from '../lib/types'
import { searchTitles, trendingTitles, tmdbSource } from '../lib/tmdb'
import { KIND } from '../lib/media'
import { errorMessage } from '../lib/format'
import { useKind, useQueryState, useMovieDetail } from '../state/useParams'
import { useCollection } from '../state/Collection'
import { MovieCard } from '../components/MovieCard'
import { EmptyState } from '../components/EmptyState'
import { CloudArt, Loading, SearchArt } from '../components/Illustrations'

export function Discover() {
  const kind = useKind()
  const K = KIND[kind]
  const [q, setQ] = useQueryState('q')
  const [logMode] = useQueryState('log')
  const [input, setInput] = useState(q)
  const [trendingFor, setTrendingFor] = useState<{ kind: string; list: MovieMeta[] } | null>(null)
  const trending = trendingFor?.kind === kind ? trendingFor.list : null
  const { open } = useMovieDetail()
  const { online } = useCollection()
  const [retry, setRetry] = useState(0)

  // Search results belong to the query (and kind, and retry) they were fetched for, so a new
  // query shows "loading" and no stale results without resetting state in an effect.
  const searchKey = q ? `${kind}|${retry}|${q}` : null
  const [found, setFound] = useState<{ key: string; results: MovieMeta[]; page: number; totalPages: number } | null>(null)
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const current = found?.key === searchKey ? found : null
  const results = current?.results ?? []
  const page = current?.page ?? 1
  const totalPages = current?.totalPages ?? 0
  const error = failed?.key === searchKey ? failed.message : null
  const loading = loadingMore || (!!searchKey && !current && !error)

  // Debounce typing into the URL (which drives the search). Only typing triggers this.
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
    if (q || trending) return
    trendingTitles(kind)
      .then((list) => setTrendingFor({ kind, list }))
      .catch(() => setTrendingFor({ kind, list: [] }))
  }, [q, trending, kind])

  useEffect(() => {
    if (!searchKey) return
    let alive = true
    searchTitles(kind, q, 1)
      .then((r) => alive && setFound({ key: searchKey, results: r.results, page: 1, totalPages: r.totalPages }))
      .catch((e) => alive && setFailed({ key: searchKey, message: errorMessage(e) }))
    return () => {
      alive = false
    }
  }, [searchKey, kind, q])

  const loadMore = async () => {
    if (!current) return
    setLoadingMore(true)
    try {
      const r = await searchTitles(kind, q, page + 1)
      setFound((prev) =>
        prev && prev.key === current.key
          ? { ...prev, page: r.page, results: [...prev.results, ...r.results.filter((m) => !prev.results.some((p) => p.tmdbId === m.tmdbId))] }
          : prev,
      )
    } catch (e) {
      setFailed({ key: current.key, message: errorMessage(e) })
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <section className="discover">
      <form className="searchbar" role="search" onSubmit={(e) => (e.preventDefault(), setQ(input.trim()))}>
        <Search size={20} aria-hidden />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder={K.searchPlaceholder}
          aria-label={`Search ${K.many}`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        {input && (
          <button type="button" className="icon-btn small" aria-label="Clear search" onClick={() => setInput('')}>
            <X size={18} />
          </button>
        )}
      </form>
      {tmdbSource() === 'demo' && <p className="muted small">Demo mode searches a small built-in list of {K.many}.</p>}
      {logMode && (
        <div className="tip">
          <History size={18} aria-hidden />
          <span>
            <strong>{kind === 'tv' ? 'Logging series you’ve already finished:' : 'Logging movies you’ve already seen:'}</strong> search, open one and tap <em>{K.already}</em>. You can pick the date, or choose “Don’t remember”.
          </span>
        </div>
      )}

      {!online && (
        <EmptyState art={<CloudArt />} title="Search needs a connection">
          Your saved watchlist and history still work offline.
        </EmptyState>
      )}

      {online && !q && (
        <>
          <h2 className="section-title">Trending this week</h2>
          {trending === null ? (
            <Loading label={`Loading trending ${K.many}`} />
          ) : trending.length ? (
            <div className="poster-grid">
              {trending.map((m) => (
                <MovieCard key={m.tmdbId} meta={m} onOpen={() => open(m.tmdbId)} />
              ))}
            </div>
          ) : (
            <EmptyState art={<SearchArt />} title="Search for something to watch">
              Type a title above to look it up.
            </EmptyState>
          )}
        </>
      )}

      {online && q && (
        <>
          {error ? (
            <EmptyState art={<CloudArt label="Search failed" />} title="Search isn’t working right now" action={<button className="btn" onClick={() => setRetry((n) => n + 1)}>Try again</button>}>
              {error}. Your saved {K.many} aren’t affected.
            </EmptyState>
          ) : loading && results.length === 0 ? (
            <Loading label="Searching" />
          ) : results.length === 0 ? (
            <EmptyState art={<SearchArt />} title={`Nothing found for “${q}”`}>
              Check the spelling, or try the original title or fewer words.
            </EmptyState>
          ) : (
            <>
              <div className="poster-grid">
                {results.map((m) => (
                  <MovieCard key={m.tmdbId} meta={m} onOpen={() => open(m.tmdbId)} />
                ))}
              </div>
              {page < totalPages && (
                <div className="row-center">
                  <button className="btn" onClick={loadMore} disabled={loading}>
                    {loading ? 'Loading…' : 'Show more results'}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
      <p className="tmdb-credit small">Movie and TV data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
  )
}
