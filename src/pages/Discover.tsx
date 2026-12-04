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
  const [results, setResults] = useState<MovieMeta[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [trending, setTrending] = useState<MovieMeta[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { open } = useMovieDetail()
  const { online } = useCollection()
  const req = useRef(0)
  const [retry, setRetry] = useState(0)

  // Debounce typing into the URL (which drives the search). Only typing triggers this.
  const setQRef = useRef(setQ)
  setQRef.current = setQ
  useEffect(() => {
    const t = setTimeout(() => setQRef.current(input.trim()), 350)
    return () => clearTimeout(t)
  }, [input])

  // The URL changed from outside (link, back button): show it in the box.
  useEffect(() => {
    setInput((cur) => (cur.trim() === q ? cur : q))
  }, [q])

  useEffect(() => {
    if (q || trending) return
    trendingTitles(kind)
      .then(setTrending)
      .catch(() => setTrending([]))
  }, [q, trending, kind])

  useEffect(() => {
    if (!q) {
      setResults([])
      setError(null)
      return
    }
    const id = ++req.current
    setLoading(true)
    setError(null)
    searchTitles(kind, q, 1)
      .then((r) => {
        if (id !== req.current) return
        setResults(r.results)
        setPage(1)
        setTotalPages(r.totalPages)
      })
      .catch((e) => id === req.current && setError(errorMessage(e)))
      .finally(() => id === req.current && setLoading(false))
  }, [q, retry, kind])

  const loadMore = async () => {
    setLoading(true)
    try {
      const r = await searchTitles(kind, q, page + 1)
      setResults((prev) => [...prev, ...r.results.filter((m) => !prev.some((p) => p.tmdbId === m.tmdbId))])
      setPage(r.page)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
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
