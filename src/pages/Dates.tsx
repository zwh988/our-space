import { useMemo, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Dices, Heart, Plus, SlidersHorizontal, Sparkles } from 'lucide-react'
import type { DateCompletion, DateDuration, DateIdea } from '../lib/types'
import { TIER_ORDER } from '../lib/tiers'
import { compareWatchedDesc, formatDate } from '../lib/format'
import { DURATION_ORDER, DURATIONS, ideaMeta } from '../lib/dates'
import { useDates } from '../state/Dates'
import { useSession } from '../state/Session'
import { useIdeaDetail, useQueryState } from '../state/useParams'
import { DateDetail } from '../components/DateDetail'
import { AddIdeaDialog } from '../components/IdeaForm'
import { StoredPhoto } from '../components/Photos'
import { NoTier, TierBadge } from '../components/TierBadge'
import { PixelAvatar } from '../components/PixelAvatar'
import { EmptyState } from '../components/EmptyState'
import { ShufflePicker } from '../components/ShufflePicker'
import { JarArt, Loading } from '../components/Illustrations'

/** Explore → Date ideas: the jar and the ones we've done, with the idea detail beside (or over) the list. */
export function DatesLayout() {
  const dates = useDates()
  const { id, open, close } = useIdeaDetail()
  const [adding, setAdding] = useState(false)
  const done = new Set(dates.data.completions.map((c) => c.ideaId))
  const inJar = dates.data.ideas.filter((i) => !done.has(i.id)).length
  return (
    <div className={`movies food dates ${id ? 'has-detail' : ''}`}>
      <div className="movies-list">
        <header className="movies-head">
          <div className="movies-head-text">
            <h1>Date ideas</h1>
            <p className="page-lead">A jar of things to do together, and how the ones you did went.</p>
          </div>
          <div className="movies-head-art">
            <JarArt />
          </div>
        </header>
        <div className="food-subnav-row">
          <nav className="subnav" aria-label="Date ideas">
            <NavLink to="/explore/dates/jar" className="subnav-item">
              <Sparkles size={18} aria-hidden /> In the jar <span className="count">{inJar}</span>
            </NavLink>
            <NavLink to="/explore/dates/done" className="subnav-item">
              <Heart size={18} aria-hidden /> Done <span className="count">{done.size}</span>
            </NavLink>
          </nav>
          <button className="btn primary add-place-btn" onClick={() => setAdding(true)} disabled={!dates.online}>
            <Plus size={18} aria-hidden /> Add an idea
          </button>
        </div>
        <Outlet />
      </div>
      {id && (
        <div className="detail-host">
          <DateDetail key={id} ideaId={id} onClose={close} />
        </div>
      )}
      <AddIdeaDialog open={adding} onClose={() => setAdding(false)} onAdded={open} />
    </div>
  )
}

const JAR_SORTS = { new: 'Newest added', old: 'Oldest added', title: 'Title A–Z', cheap: 'Cheapest first', quick: 'Quickest first' } as const
const DONE_SORTS = { recent: 'Last done', title: 'Title A–Z', mine: 'My tier', partner: 'Partner’s tier' } as const

interface Row {
  i: DateIdea
  done: DateCompletion[]
}

export function DateList({ tab }: { tab: 'jar' | 'done' }) {
  const dates = useDates()
  const { me, partner, memberById, user } = useSession()
  const { open } = useIdeaDetail()
  const isDone = tab === 'done'
  const sorts: Record<string, string> = isDone ? DONE_SORTS : JAR_SORTS
  const [sort, setSort] = useQueryState('sort', isDone ? 'recent' : 'new')
  const [category, setCategory] = useQueryState('cat')
  const [cost, setCost] = useQueryState('cost')
  const [time, setTime] = useQueryState('time')
  const [who, setWho] = useQueryState('by')
  const [needs, setNeeds] = useQueryState('needs')
  const [showFilters, setShowFilters] = useState(false)
  const [picker, setPicker] = useState(false)

  const rows: Row[] = useMemo(
    () => dates.data.ideas.map((i) => ({ i, done: dates.completions(i.id) })).filter((r) => (r.done.length > 0) === isDone),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dates.data, isDone],
  )
  const categories = useMemo(() => [...new Set(rows.map((r) => r.i.category).filter(Boolean))].sort() as string[], [rows])
  const myTier = (id: string) => dates.ratings(id).find((r) => r.userId === user?.id)?.tier
  const partnerTier = (id: string) => (partner ? dates.ratings(id).find((r) => r.userId === partner.userId)?.tier : undefined)
  const durationRank = (d: DateIdea['duration']) => (d ? DURATION_ORDER.indexOf(d) : 9)

  const filtered = useMemo(() => {
    const out = rows.filter(
      ({ i }) =>
        (!category || i.category === category) &&
        (!cost || (i.costLevel != null && i.costLevel <= Number(cost))) &&
        (!time || (i.duration != null && durationRank(i.duration) <= DURATION_ORDER.indexOf(time as DateDuration))) &&
        (!who || i.addedBy === who) &&
        (!needs || !myTier(i.id)),
    )
    // Tiers sort by their order (S first); unrated last. They are never turned into numbers to average.
    const byTier = (t?: string) => (t ? TIER_ORDER[t as keyof typeof TIER_ORDER] : 99)
    out.sort((a, b) => {
      switch (sort) {
        case 'old':
          return a.i.createdAt.localeCompare(b.i.createdAt)
        case 'title':
          return a.i.title.localeCompare(b.i.title)
        case 'cheap':
          return (a.i.costLevel ?? 9) - (b.i.costLevel ?? 9) || a.i.title.localeCompare(b.i.title)
        case 'quick':
          return durationRank(a.i.duration) - durationRank(b.i.duration) || a.i.title.localeCompare(b.i.title)
        case 'recent':
          return compareWatchedDesc(a.done[0]?.doneOn ?? null, b.done[0]?.doneOn ?? null) || b.done[0].createdAt.localeCompare(a.done[0].createdAt)
        case 'mine':
          return byTier(myTier(a.i.id)) - byTier(myTier(b.i.id)) || a.i.title.localeCompare(b.i.title)
        case 'partner':
          return byTier(partnerTier(a.i.id)) - byTier(partnerTier(b.i.id)) || a.i.title.localeCompare(b.i.title)
        default:
          return b.i.createdAt.localeCompare(a.i.createdAt)
      }
    })
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, category, cost, time, who, needs, sort, dates.data])

  const activeFilters = [category, cost, time, who, needs].filter(Boolean).length
  const clearFilters = () => {
    setCategory('')
    setCost('')
    setTime('')
    setWho('')
    setNeeds('')
  }

  if (!dates.loaded) return <Loading label="Loading date ideas" />

  if (rows.length === 0) {
    return isDone ? (
      <EmptyState art={<JarArt />} title="No dates done yet">
        When you’ve done one, open it and tap “We did this”. Then you can both rate it and add photos.
      </EmptyState>
    ) : (
      <EmptyState art={<JarArt />} title="The jar is empty">
        Add things you’d like to do together. They show up here for both of you, and you can pick one at random.
      </EmptyState>
    )
  }

  return (
    <section>
      <div className="toolbar">
        <button className="btn picker-btn" onClick={() => setPicker(true)}>
          <Dices size={18} aria-hidden /> {isDone ? 'Do one again' : 'Pick from the jar'}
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
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Any category</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {!isDone && (
            <>
              <label className="field inline">
                <span>Cost</span>
                <select value={cost} onChange={(e) => setCost(e.target.value)}>
                  <option value="">Any cost</option>
                  <option value="0">Free only</option>
                  <option value="1">Up to $</option>
                  <option value="2">Up to $$</option>
                </select>
              </label>
              <label className="field inline">
                <span>Time</span>
                <select value={time} onChange={(e) => setTime(e.target.value)}>
                  <option value="">Any length</option>
                  {DURATION_ORDER.slice(0, 3).map((d) => (
                    <option key={d} value={d}>
                      Up to {DURATIONS[d].toLowerCase()}
                    </option>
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
            </>
          )}
          {isDone && (
            <label className="check-row">
              <input type="checkbox" checked={!!needs} onChange={(e) => setNeeds(e.target.checked ? '1' : '')} />
              <span>Needs my rating</span>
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
        {filtered.length === rows.length ? `${rows.length} ${rows.length === 1 ? 'idea' : 'ideas'}` : `${filtered.length} of ${rows.length} ideas`}
      </p>

      {filtered.length === 0 ? (
        <EmptyState art={<JarArt />} title="No ideas match these filters" />
      ) : (
        <ul className="movie-list place-list">
          {filtered.map(({ i, done }) => {
            const ratings = dates.ratings(i.id)
            const photo = ratings.find((r) => r.userId === user?.id)?.photos[0] ?? ratings.find((r) => r.photos.length)?.photos[0]
            const by = memberById(i.addedBy)
            const mt = myTier(i.id)
            const pt = partnerTier(i.id)
            return (
              <li key={i.id}>
                <button className="movie-row place-row" onClick={() => open(i.id)}>
                  {photo ? (
                    <StoredPhoto bucket="date-photos" path={photo} alt={i.title} className="place-thumb" />
                  ) : (
                    <span className="place-thumb place-thumb-empty idea-thumb" aria-hidden>
                      <Heart size={22} />
                    </span>
                  )}
                  <span className="movie-row-main">
                    <strong>{i.title}</strong>
                    <span className="muted">{ideaMeta(i) || 'No details yet'}</span>
                  </span>
                  <span className="movie-row-side">
                    {isDone ? (
                      <>
                        <span className="place-tiers" aria-label={`You: ${mt ?? 'not rated'}${partner ? `, ${partner.displayName}: ${pt ?? 'not rated'}` : ''}`}>
                          {mt ? <TierBadge tier={mt} size="sm" /> : <NoTier size="sm" />}
                          {partner && (pt ? <TierBadge tier={pt} size="sm" /> : <NoTier size="sm" />)}
                        </span>
                        <span className="muted small">{done[0].doneOn ? formatDate(done[0].doneOn, { day: 'numeric', month: 'short' }) : done.length > 1 ? `${done.length}×` : ''}</span>
                      </>
                    ) : (
                      <>
                        {by && <PixelAvatar avatar={by.avatar} size={24} title={`Added by ${by.displayName}${by.userId === user?.id ? ' (you)' : ''}`} />}
                        <span className="muted small">{formatDate(i.createdAt, { day: 'numeric', month: 'short' })}</span>
                      </>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <ShufflePicker
        open={picker}
        onClose={() => setPicker(false)}
        items={filtered.map(({ i }) => ({ id: i.id, title: i.title, sub: ideaMeta(i) }))}
        onChoose={open}
        title={isDone ? 'Which one again?' : 'Tonight’s date is…'}
        scopeNote={activeFilters ? `Picking from ${filtered.length} filtered ideas` : `Picking from all ${filtered.length} ideas`}
        chooseLabel="Let’s do this"
        emptyText="Nothing to pick from — add an idea or loosen the filters."
      />
    </section>
  )
}
