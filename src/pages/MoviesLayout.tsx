import { NavLink, Outlet } from 'react-router-dom'
import { Bookmark, Eye, Search } from 'lucide-react'
import { useMovieDetail } from '../state/useParams'
import { useCollection } from '../state/Collection'
import { MovieDetail } from '../components/MovieDetail'
import { ClapperArt } from '../components/Illustrations'

export function MoviesLayout() {
  const { tmdbId, close } = useMovieDetail()
  const c = useCollection()
  const watchedCount = new Set(c.data.watched.map((w) => w.movieId)).size
  return (
    <div className={`movies ${tmdbId ? 'has-detail' : ''}`}>
      <div className="movies-list">
        <header className="movies-head">
          <div className="movies-head-text">
            <h1>Movies</h1>
            <p className="page-lead">Find, plan, watch and rate — together.</p>
          </div>
          <div className="movies-head-art">
            <ClapperArt />
          </div>
        </header>
        <nav className="subnav" aria-label="Movies">
          <NavLink to="/movies/discover" className="subnav-item">
            <Search size={18} aria-hidden /> Discover
          </NavLink>
          <NavLink to="/movies/watchlist" className="subnav-item">
            <Bookmark size={18} aria-hidden /> Watchlist <span className="count">{c.data.watchlist.length}</span>
          </NavLink>
          <NavLink to="/movies/watched" className="subnav-item">
            <Eye size={18} aria-hidden /> Watched <span className="count">{watchedCount}</span>
          </NavLink>
        </nav>
        <Outlet />
      </div>
      {tmdbId && (
        <div className="detail-host">
          <MovieDetail key={tmdbId} tmdbId={tmdbId} onClose={close} />
        </div>
      )}
    </div>
  )
}
