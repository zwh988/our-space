import { lazy, useMemo, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { ArrowRight, CalendarDays, Images, LayoutGrid, Plus, Star } from 'lucide-react'
import type { Memory } from '../lib/types'
import { formatDate, todayISO } from '../lib/format'
import { groupByYear, onThisDay, sinceLabel, yearsAgoLabel } from '../lib/memories'
import { MemoriesProvider, useMemories } from '../state/Memories'
import { useDetailParam, useQueryState } from '../state/useParams'
import { EmptyState } from '../components/EmptyState'
import { AlbumArt, Loading } from '../components/Illustrations'
import { StoredPhoto } from '../components/Photos'

const MemoryDetail = lazy(() => import('../components/MemoryDetail').then((m) => ({ default: m.MemoryDetail })))
const MemoryDialog = lazy(() => import('../components/MemoryForm').then((m) => ({ default: m.MemoryDialog })))

/** Together routes: memories data loads only in this part of the app (and for Home's On this day card). */
export function MemoriesScope() {
  return (
    <MemoriesProvider>
      <Outlet />
    </MemoriesProvider>
  )
}

/** The Together page's live card. */
export function MemoriesCard() {
  const mem = useMemories()
  const milestones = mem.data.memories.filter((m) => m.milestone).length
  return (
    <Link to="/together/memories" className="placeholder-card live-card">
      <div className="placeholder-icon" style={{ background: 'var(--sun-soft)' }}>
        <Images size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>Memories</h3>
          <ArrowRight size={18} aria-hidden />
        </div>
        <p>Photos, milestones and moments.</p>
        <p className="muted small">
          {mem.data.memories.length} {mem.data.memories.length === 1 ? 'memory' : 'memories'}
          {milestones ? ` · ${milestones} milestone${milestones === 1 ? '' : 's'}` : ''}
        </p>
      </div>
    </Link>
  )
}

/** Home: memories from this day in earlier years (shown only when there are some). Mounts its own provider. */
export function OnThisDayHomeCard() {
  return (
    <MemoriesProvider>
      <OnThisDayInner />
    </MemoriesProvider>
  )
}

function OnThisDayInner() {
  const mem = useMemories()
  const list = onThisDay(mem.data.memories, todayISO())
  if (list.length === 0) return null
  return (
    <section className="card on-this-day">
      <div className="card-head">
        <h2>On this day</h2>
        <Link to="/together/memories" className="link">
          Memories
        </Link>
      </div>
      <ul className="otd-list">
        {list.slice(0, 3).map(({ memory, years }) => (
          <li key={memory.id}>
            <Link to={`/together/memories?m=${encodeURIComponent(memory.id)}`} className="otd-item">
              <Thumb memory={memory} />
              <span>
                <small>{yearsAgoLabel(years)}</small>
                <strong>{memory.title}</strong>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Together → Memories: a timeline by year, all the photos, or the milestones; the memory detail beside (or over) it. */
export function MemoriesPage() {
  const mem = useMemories()
  const { id, open, close } = useDetailParam('m')
  const [view, setView] = useQueryState('view', 'timeline')
  const [adding, setAdding] = useState(false)
  const memories = mem.data.memories
  const photoCount = memories.reduce((n, m) => n + m.photos.length, 0)
  const milestones = memories.filter((m) => m.milestone).length

  return (
    <div className={`list-detail ${id ? 'has-detail' : ''}`}>
      <div className="list-pane">
        <header className="section-head">
          <div className="section-head-text">
            <h1>Memories</h1>
            <p className="page-lead">Photos, milestones and moments we want to keep.</p>
          </div>
          <div className="section-head-art">
            <AlbumArt label="" />
          </div>
        </header>
        <div className="subnav-row">
          <nav className="subnav" aria-label="Memories views">
            {(
              [
                ['timeline', CalendarDays, 'Timeline', memories.length],
                ['photos', LayoutGrid, 'Photos', photoCount],
                ['milestones', Star, 'Milestones', milestones],
              ] as const
            ).map(([key, Icon, label, n]) => (
              <button key={key} type="button" className={`subnav-item ${view === key ? 'active' : ''}`} aria-pressed={view === key} onClick={() => setView(key)}>
                <Icon size={18} aria-hidden /> {label} <span className="count">{n}</span>
              </button>
            ))}
          </nav>
          <button className="btn primary add-btn" onClick={() => setAdding(true)} disabled={!mem.online}>
            <Plus size={18} aria-hidden /> Add a memory
          </button>
        </div>

        {!mem.loaded ? (
          <Loading />
        ) : memories.length === 0 ? (
          <EmptyState art={<AlbumArt />} title="No memories yet" action={<button className="btn primary" onClick={() => setAdding(true)} disabled={!mem.online}><Plus size={18} aria-hidden /> Add the first one</button>}>
            Keep the moments you want to remember: a trip, a first, a good night in. Add photos, and star the big ones as milestones.
          </EmptyState>
        ) : view === 'photos' ? (
          <PhotoGrid memories={memories} onOpen={open} />
        ) : view === 'milestones' ? (
          <Milestones memories={memories} onOpen={open} />
        ) : (
          <Timeline memories={memories} onOpen={open} />
        )}
      </div>
      {id && (
        <div className="detail-host">
          <MemoryDetail key={id} memoryId={id} onClose={close} />
        </div>
      )}
      {adding && <MemoryDialog open={adding} onClose={() => setAdding(false)} onSaved={open} />}
    </div>
  )
}

function Thumb({ memory }: { memory: Memory }) {
  return memory.photos[0] ? (
    <StoredPhoto bucket="memory-photos" path={memory.photos[0]} alt="" className="memory-thumb" />
  ) : (
    <span className="photo-tile memory-thumb memory-thumb-empty">
      <AlbumArt label="" />
    </span>
  )
}

function Timeline({ memories, onOpen }: { memories: Memory[]; onOpen(id: string): void }) {
  const groups = useMemo(() => groupByYear(memories), [memories])
  return (
    <div className="memory-timeline">
      {groups.map((g) => (
        <section key={g.key} className="memory-year">
          <h2 className="group-title">{g.label}</h2>
          <ul className="memory-list">
            {g.items.map((m) => (
              <li key={m.id}>
                <button type="button" className="memory-item" onClick={() => onOpen(m.id)}>
                  <Thumb memory={m} />
                  <span className="memory-item-text">
                    <strong>
                      {m.milestone && <Star size={15} className="milestone-star" aria-label="Milestone" />} {m.title}
                    </strong>
                    <small className="muted">
                      {m.happenedOn ? formatDate(m.happenedOn, { day: 'numeric', month: 'short' }) : 'Date not recorded'}
                      {m.photos.length ? ` · ${m.photos.length} photo${m.photos.length === 1 ? '' : 's'}` : ''}
                    </small>
                    {m.note && <span className="memory-snippet">{m.note}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function PhotoGrid({ memories, onOpen }: { memories: Memory[]; onOpen(id: string): void }) {
  const photos = useMemo(() => groupByYear(memories).flatMap((g) => g.items.flatMap((m) => m.photos.map((p) => ({ p, m })))), [memories])
  if (photos.length === 0)
    return (
      <EmptyState art={<AlbumArt />} title="No photos yet">
        Add photos to a memory and they’ll all show up here.
      </EmptyState>
    )
  return (
    <div className="memory-photo-grid">
      {photos.map(({ p, m }) => (
        <StoredPhoto key={p} bucket="memory-photos" path={p} alt={m.title} onClick={() => onOpen(m.id)} />
      ))}
    </div>
  )
}

function Milestones({ memories, onOpen }: { memories: Memory[]; onOpen(id: string): void }) {
  const today = todayISO()
  const list = memories.filter((m) => m.milestone && m.happenedOn).sort((a, b) => (a.happenedOn! < b.happenedOn! ? -1 : 1))
  if (list.length === 0)
    return (
      <EmptyState art={<AlbumArt />} title="No milestones yet">
        Star a memory as a milestone (first date, moving in, a proposal…) and it’s remembered here, with a notification each year.
      </EmptyState>
    )
  return (
    <ol className="milestone-line">
      {list.map((m) => (
        <li key={m.id}>
          <button type="button" className="milestone-item" onClick={() => onOpen(m.id)}>
            <span className="milestone-dot" aria-hidden />
            <span className="memory-item-text">
              <small className="muted">
                {formatDate(m.happenedOn!, { day: 'numeric', month: 'long', year: 'numeric' })} · {sinceLabel(m.happenedOn!, today)}
              </small>
              <strong>{m.title}</strong>
            </span>
            <Thumb memory={m} />
          </button>
        </li>
      ))}
    </ol>
  )
}
