import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bookmark, Eye, Film, Search, Tv } from 'lucide-react'
import { useKind, useMovieDetail } from '../state/useParams'
import { KIND } from '../lib/media'
import { useCollection } from '../state/Collection'
import { MovieDetail } from '../components/MovieDetail'
import { ClapperArt } from '../components/Illustrations'

export function MoviesLayout() {
  const { tmdbId, close } = useMovieDetail()
  // Switching Movies ↔ Series keeps you on the same sub-tab.
  const tab = useLocation().pathname.split('/')[2] || 'watchlist'
  const c = useCollection()
  const kind = useKind()
  const K = KIND[kind]
  const isKind = (movieId: string) => c.movie(movieId)?.kind === kind
  const watchedCount = new Set(c.data.watched.filter((w) => isKind(w.movieId)).map((w) => w.movieId)).size
  const watchlistCount = c.data.watchlist.filter((w) => isKind(w.movieId)).length
  return (
    <div className={`list-detail ${tmdbId ? 'has-detail' : ''}`}>
      <div className="list-pane">
        <header className="section-head">
          <div className="section-head-text">
            <h1>Watch</h1>
            <p className="page-lead">Find, plan, watch and rate — together.</p>
          </div>
          <div className="section-head-art">
            <ClapperArt />
          </div>
        </header>
        <div className="segmented kind-switch" role="tablist" aria-label="Movies or series">
          {(['movie', 'tv'] as const).map((k) => (
            <NavLink key={k} to={`/${KIND[k].path}/${tab}`} role="tab" aria-selected={k === kind} className={k === kind ? 'on' : ''}>
              {k === 'tv' ? <Tv size={18} aria-hidden /> : <Film size={18} aria-hidden />} {KIND[k].name}
            </NavLink>
          ))}
        </div>
        <nav className="subnav" aria-label={K.name}>
          <NavLink to={`/${K.path}/discover`} className="subnav-item">
            <Search size={18} aria-hidden /> Discover
          </NavLink>
          <NavLink to={`/${K.path}/watchlist`} className="subnav-item">
            <Bookmark size={18} aria-hidden /> Watchlist <span className="count">{watchlistCount}</span>
          </NavLink>
          <NavLink to={`/${K.path}/watched`} className="subnav-item">
            <Eye size={18} aria-hidden /> {K.watched} <span className="count">{watchedCount}</span>
          </NavLink>
        </nav>
        {/* Remount the tab when switching Movies ↔ Series so search results and trending reload. */}
        <Outlet key={kind} />
      </div>
      {tmdbId && (
        <div className="detail-host">
          <MovieDetail key={`${kind}:${tmdbId}`} kind={kind} tmdbId={tmdbId} onClose={close} />
        </div>
      )}
    </div>
  )
}
