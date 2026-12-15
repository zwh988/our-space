import { useEffect, useState } from 'react'
import type { MovieMeta } from '../lib/types'
import { trendingTitles } from '../lib/tmdb'
import { KIND } from '../lib/media'
import { useKind, useMovieDetail } from '../state/useParams'
import { useCollection } from '../state/Collection'
import { MovieCard } from '../components/MovieCard'
import { EmptyState } from '../components/EmptyState'
import { CloudArt, Loading, SearchArt } from '../components/Illustrations'

/** Watch → Trending: this week's trending movies or series. Searching lives in the search box above every Watch view. */
export function Discover() {
  const kind = useKind()
  const K = KIND[kind]
  const [trendingFor, setTrendingFor] = useState<{ kind: string; list: MovieMeta[] } | null>(null)
  const trending = trendingFor?.kind === kind ? trendingFor.list : null
  const { open } = useMovieDetail()
  const { online } = useCollection()

  useEffect(() => {
    if (trending) return
    trendingTitles(kind)
      .then((list) => setTrendingFor({ kind, list }))
      .catch(() => setTrendingFor({ kind, list: [] }))
  }, [trending, kind])

  return (
    <section className="discover">
      {!online ? (
        <EmptyState art={<CloudArt />} title="Trending needs a connection">
          Your saved watchlist and history still work offline.
        </EmptyState>
      ) : (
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
            <EmptyState art={<SearchArt />} title="Nothing trending right now">
              Use the search box above to look up a title.
            </EmptyState>
          )}
        </>
      )}
      <p className="tmdb-credit small">Movie and TV data and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
  )
}
