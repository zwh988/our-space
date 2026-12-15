import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Bookmark, CalendarDays, CheckSquare, Dices, Eye, Film, Hammer, Heart as HeartIcon, Images, PiggyBank, Search, Star, Tv, UtensilsCrossed, Wallet } from 'lucide-react'
import type { Movie } from '../lib/types'
import { useCollection } from '../state/Collection'
import { useFood } from '../state/Food'
import { useDates } from '../state/Dates'
import { useSession } from '../state/Session'
import { MovieCard } from '../components/MovieCard'
import { PixelAvatar } from '../components/PixelAvatar'
import { RandomPicker } from '../components/RandomPicker'
import { ShufflePicker } from '../components/ShufflePicker'
import { ideaMeta } from '../lib/dates'
import { Heart, PixelStar, Sparkle, Tape } from '../components/Decor'
import { MODULES } from '../lib/modules'
import { KIND } from '../lib/media'
import { compareWatchedDesc, formatDate } from '../lib/format'

// The "To do" card loads after the first screen, so tasks add almost nothing to the first download.
const ToDoCard = lazy(() => import('../components/ToDoCard').then((m) => ({ default: m.ToDoCard })))
const BalanceHomeCard = lazy(() => import('./Expenses').then((m) => ({ default: m.BalanceHomeCard })))
const OnThisDayHomeCard = lazy(() => import('./Memories').then((m) => ({ default: m.OnThisDayHomeCard })))
const ComingUpCard = lazy(() => import('../components/ComingUpCard').then((m) => ({ default: m.ComingUpCard })))

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function Home() {
  const c = useCollection()
  const food = useFood()
  const dates = useDates()
  const { me, partner, membership, user } = useSession()
  const nav = useNavigate()
  const [homeQ, setHomeQ] = useState('')
  const [picker, setPicker] = useState(false)
  const [datePicker, setDatePicker] = useState(false)
  const openMovie = (m: Movie, tab = 'watchlist') => nav(`/${KIND[m.kind].path}/${tab}?m=${m.tmdbId}`)

  const watchlist = useMemo(
    () =>
      [...c.data.watchlist]
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
        .map((e) => c.movie(e.movieId))
        .filter((m): m is Movie => !!m),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the context lookups used here are derived from the data listed; the context object itself is new on every render
    [c.data],
  )

  const recentWatched = useMemo(() => {
    const seen = new Set<string>()
    return [...c.data.watched]
      .sort((a, b) => compareWatchedDesc(a.watchedOn, b.watchedOn) || b.createdAt.localeCompare(a.createdAt))
      .filter((w) => (seen.has(w.movieId) ? false : (seen.add(w.movieId), true)))
      .map((w) => ({ w, m: c.movie(w.movieId) }))
      .filter((x): x is { w: typeof x.w; m: Movie } => !!x.m)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the context lookups used here are derived from the data listed; the context object itself is new on every render
  }, [c.data])

  // "Movie night" picks from movies only.
  const movieWatchlist = watchlist.filter((m) => m.kind === 'movie')
  const needsMyRating = recentWatched.filter(({ m }) => !c.ratings(m.id).some((r) => r.userId === user?.id))
  // Movies, series and food places you've been to but haven't rated, newest first.
  const waiting = [
    ...needsMyRating.map(({ m, w }) => ({
      key: m.id,
      title: m.title,
      date: w.watchedOn,
      sub: w.watchedOn ? `${KIND[m.kind].watchedVerb} ${formatDate(w.watchedOn, { day: 'numeric', month: 'short' })}` : KIND[m.kind].watchedVerb,
      go: () => openMovie(m, 'watched'),
    })),
    ...food.data.places
      .filter((p) => food.visits(p.id).length > 0 && !food.ratings(p.id).some((r) => r.userId === user?.id))
      .map((p) => {
        const d = food.visits(p.id)[0].visitedOn
        return {
          key: p.id,
          title: p.name,
          date: d,
          sub: d ? `Visited ${formatDate(d, { day: 'numeric', month: 'short' })}` : 'Visited',
          go: () => nav(`/together/food/visited?p=${p.id}`),
        }
      }),
    ...dates.data.ideas
      .filter((i) => dates.completions(i.id).length > 0 && !dates.ratings(i.id).some((r) => r.userId === user?.id))
      .map((i) => {
        const d = dates.completions(i.id)[0].doneOn
        return {
          key: i.id,
          title: i.title,
          date: d,
          sub: d ? `Date · ${formatDate(d, { day: 'numeric', month: 'short' })}` : 'Date',
          go: () => nav(`/together/dates/done?d=${i.id}`),
        }
      }),
  ].sort((a, b) => compareWatchedDesc(a.date, b.date))
  const jar = dates.data.ideas.filter((i) => dates.completions(i.id).length === 0)
  const watchedCount = recentWatched.length
  const ratedCount = c.data.ratings.filter((r) => r.userId === user?.id).length

  return (
    <div className="page home">
      <section className="hero paper">
        <Tape className="hero-tape" />
        <Sparkle className="hero-deco s1" size={22} />
        <Heart className="hero-deco s2" size={20} />
        <PixelStar className="hero-deco s3" size={16} />
        <div className="hero-people">
          {me && <PixelAvatar avatar={me.avatar} size={64} title={me.displayName} />}
          {partner ? (
            <PixelAvatar avatar={partner.avatar} size={64} title={partner.displayName} />
          ) : (
            <Link to="/settings" className="partner-slot" aria-label="Invite your partner">
              +
            </Link>
          )}
        </div>
        <div className="hero-text">
          <p className="hero-hello">
            {greeting()}, {me?.displayName ?? 'you'}!
          </p>
          <h1>{membership?.household.name}</h1>
          <p className="muted">{partner ? `You and ${partner.displayName}` : 'Invite your partner from Settings to share this space.'}</p>
        </div>
        <div className="stats">
          <Link to="/movies/watchlist" className="stat">
            <Bookmark size={18} aria-hidden />
            <b>{c.data.watchlist.length}</b>
            <span>to watch</span>
          </Link>
          <Link to="/movies/watched" className="stat">
            <Eye size={18} aria-hidden />
            <b>{watchedCount}</b>
            <span>watched</span>
          </Link>
          <Link to="/movies/watched?sort=mine" className="stat">
            <Star size={18} aria-hidden />
            <b>{ratedCount}</b>
            <span>rated by you</span>
          </Link>
        </div>
      </section>

      <form
        className="searchbar home-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          const q = homeQ.trim()
          nav(q ? `/movies/watchlist?q=${encodeURIComponent(q)}` : '/movies/watchlist?search=1')
        }}
      >
        <Search size={20} aria-hidden />
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="Find a movie or series to add…"
          aria-label="Search movies and series"
          value={homeQ}
          onChange={(e) => setHomeQ(e.target.value)}
        />
      </form>

      <div className="home-grid">
        <Suspense fallback={null}>
          <ComingUpCard />
          <ToDoCard />
          <BalanceHomeCard />
          <OnThisDayHomeCard />
        </Suspense>

        <section className="card tonight">
          <h2>Movie night?</h2>
          <p className="muted">Can’t decide? Let the dice choose from your watchlist.</p>
          <div className="row-wrap">
            <button className="btn primary" onClick={() => setPicker(true)} disabled={movieWatchlist.length === 0}>
              <Dices size={18} aria-hidden /> Pick a movie
            </button>
            <Link to="/movies/watchlist?search=1" className="btn">
              <Search size={18} aria-hidden /> Find movies
            </Link>
          </div>
        </section>

        <section className="card tonight date-night">
          <h2>Date night?</h2>
          <p className="muted">{jar.length ? `${jar.length} ${jar.length === 1 ? 'idea' : 'ideas'} in the jar. Pull one out.` : 'The jar is empty. Add a few ideas to pick from.'}</p>
          <div className="row-wrap">
            <button className="btn primary" onClick={() => setDatePicker(true)} disabled={jar.length === 0}>
              <Dices size={18} aria-hidden /> Pick from the jar
            </button>
            <Link to="/together/dates" className="btn">
              <HeartIcon size={18} aria-hidden /> Date ideas
            </Link>
          </div>
        </section>

        {waiting.length > 0 && (
          <section className="card">
            <h2>Waiting for your rating</h2>
            <ul className="mini-list">
              {waiting.slice(0, 4).map((x) => (
                <li key={x.key}>
                  <button className="mini-row" onClick={x.go}>
                    <span>{x.title}</span>
                    <span className="muted small">{x.sub}</span>
                    <ArrowRight size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="card span-all">
          <div className="card-head">
            <h2>Recently added to the watchlist</h2>
            <Link to="/movies/watchlist" className="link">
              See all
            </Link>
          </div>
          {watchlist.length ? (
            <div className="poster-row">
              {watchlist.slice(0, 10).map((m) => (
                <MovieCard key={m.id} meta={m} onOpen={() => openMovie(m)} />
              ))}
            </div>
          ) : (
            <p className="muted">
              Nothing yet — <Link to="/movies/watchlist?search=1">search for a movie</Link> to start your list.
            </p>
          )}
        </section>

        {recentWatched.length > 0 && (
          <section className="card span-all">
            <div className="card-head">
              <h2>Recently watched</h2>
              <Link to="/movies/watched" className="link">
                History
              </Link>
            </div>
            <div className="poster-row">
              {recentWatched.slice(0, 10).map(({ m, w }) => (
                <MovieCard key={m.id} meta={m} onOpen={() => openMovie(m, 'watched')} caption={w.watchedOn ? formatDate(w.watchedOn, { day: 'numeric', month: 'short' }) : 'Date not recorded'} />
              ))}
            </div>
          </section>
        )}

        <section className="card span-all">
          <div className="card-head">
            <h2>Our modules</h2>
          </div>
          <div className="module-grid">
            <Link to="/movies" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--grape-soft)' }}>
                <Film size={20} aria-hidden />
              </span>
              <span>
                <strong>Movies</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/series" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--grape-soft)' }}>
                <Tv size={20} aria-hidden />
              </span>
              <span>
                <strong>Series</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/together/food" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--grape-soft)' }}>
                <UtensilsCrossed size={20} aria-hidden />
              </span>
              <span>
                <strong>Food places</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/together/dates" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--pink-soft)' }}>
                <HeartIcon size={20} aria-hidden />
              </span>
              <span>
                <strong>Date ideas</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/together/memories" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--sun-soft)' }}>
                <Images size={20} aria-hidden />
              </span>
              <span>
                <strong>Memories</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/together/calendar" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--sky-soft)' }}>
                <CalendarDays size={20} aria-hidden />
              </span>
              <span>
                <strong>Calendar</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/household/tasks" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--mint-soft)' }}>
                <CheckSquare size={20} aria-hidden />
              </span>
              <span>
                <strong>Tasks</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/household/expenses" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--mint-soft)' }}>
                <Wallet size={20} aria-hidden />
              </span>
              <span>
                <strong>Expenses</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/household/budgets" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--pink-soft)' }}>
                <PiggyBank size={20} aria-hidden />
              </span>
              <span>
                <strong>Budgets</strong>
                <small>Ready</small>
              </span>
            </Link>
            <Link to="/household/renovation" className="module-tile live">
              <span className="module-icon" style={{ background: 'var(--sun-soft)' }}>
                <Hammer size={20} aria-hidden />
              </span>
              <span>
                <strong>Renovation</strong>
                <small>Ready</small>
              </span>
            </Link>
            {Object.values(MODULES).map((m) => {
              const Icon = m.icon
              return (
                <div key={m.key} className="module-tile planned" aria-label={`${m.name}: planned`}>
                  <span className="module-icon" style={{ background: m.color }}>
                    <Icon size={20} aria-hidden />
                  </span>
                  <span>
                    <strong>{m.name}</strong>
                    <small>Planned</small>
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <RandomPicker open={picker} onClose={() => setPicker(false)} movies={movieWatchlist} onOpenMovie={(id) => nav(`/movies/watchlist?m=${id}`)} scopeNote={`Picking from all ${movieWatchlist.length} movies on the watchlist`} />
      <ShufflePicker
        open={datePicker}
        onClose={() => setDatePicker(false)}
        items={jar.map((i) => ({ id: i.id, title: i.title, sub: ideaMeta(i) }))}
        onChoose={(id) => nav(`/together/dates/jar?d=${id}`)}
        title="Tonight’s date is…"
        scopeNote={`Picking from all ${jar.length} ideas in the jar`}
        chooseLabel="Let’s do this"
        emptyText="The jar is empty — add an idea first."
      />
    </div>
  )
}
