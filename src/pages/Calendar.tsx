import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, CalendarDays, List, Plus } from 'lucide-react'
import type { CalendarEventInput, EventCategory, Task } from '../lib/types'
import { CATEGORIES, categoryOf, dayHeading, eventsByDay, monthGrid, monthOf, shiftMonth, timeLabel, WEEKDAYS, type Occurrence } from '../lib/calendar'
import { addDaysISO } from '../lib/days'
import { monthLabel, todayISO } from '../lib/format'
import { useCalendar } from '../state/Calendar'
import { useTasks } from '../state/Tasks'
import { useSession } from '../state/Session'
import { useDetailParam, useQueryState } from '../state/useParams'
import { ListToolbar } from '../components/ListToolbar'
import { EventDetail } from '../components/EventDetail'
import { EventDialog } from '../components/EventForm'
import { TaskCheck } from '../components/TaskBits'
import { CalendarArt, Loading } from '../components/Illustrations'
import { EmptyState } from '../components/EmptyState'
import { PixelAvatar } from '../components/PixelAvatar'

const UPCOMING_DAYS = 60

/** Together → Calendar: a month grid with the chosen day's agenda (side by side when there's room), or an upcoming list. */
export function CalendarPage() {
  const cal = useCalendar()
  const tasks = useTasks()
  const { user } = useSession()
  const today = todayISO()
  const { id, open, close } = useDetailParam('e')
  const [view, setView] = useQueryState('view', 'month')
  const [day, setDay] = useQueryState('day', today)
  const [month, setMonth] = useQueryState('month', monthOf(day))
  const [forWhom, setForWhom] = useQueryState('for')
  const [category, setCategory] = useQueryState('cat')
  const [showTasks, setShowTasks] = useQueryState('tasks', 'on')
  const [adding, setAdding] = useState<Partial<CalendarEventInput> | null>(null)

  const grid = useMemo(() => monthGrid(month), [month])
  const from = view === 'upcoming' ? today : grid[0]
  const to = view === 'upcoming' ? addDaysISO(today, UPCOMING_DAYS - 1) : grid[grid.length - 1]

  const events = useMemo(
    () =>
      cal.data.events.filter(
        (e) =>
          (!category || e.category === category) &&
          (!forWhom || (forWhom === 'mine' ? e.forUser === null || e.forUser === user?.id : forWhom === 'partner' ? e.forUser !== null && e.forUser !== user?.id : e.forUser === null)),
      ),
    [cal.data.events, category, forWhom, user?.id],
  )
  const byDay = useMemo(() => eventsByDay(events, from, to), [events, from, to])
  const tasksByDay = useMemo(() => {
    const m = new Map<string, Task[]>()
    if (showTasks !== 'on') return m
    for (const t of tasks.data.tasks) {
      if (t.doneAt || !t.dueOn || t.dueOn < from || t.dueOn > to) continue
      if (forWhom === 'mine' && t.forUser !== null && t.forUser !== user?.id) continue
      if (forWhom === 'partner' && (t.forUser === null || t.forUser === user?.id)) continue
      if (forWhom === 'both' && t.forUser !== null) continue
      m.set(t.dueOn, [...(m.get(t.dueOn) ?? []), t])
    }
    return m
  }, [tasks.data.tasks, showTasks, from, to, forWhom, user?.id])

  const activeFilters = [forWhom, category, showTasks === 'on' ? '' : 'off'].filter(Boolean).length
  const clearFilters = () => {
    setForWhom('')
    setCategory('')
    setShowTasks('on')
  }
  const pickDay = (d: string) => {
    setDay(d)
    if (monthOf(d) !== month) setMonth(monthOf(d))
  }
  const goMonth = (n: number) => setMonth(shiftMonth(month, n))
  const goToday = () => {
    setDay(today)
    setMonth(monthOf(today))
  }

  return (
    <div className={`list-detail ${id ? 'has-detail' : ''}`}>
      <div className="list-pane cal-page">
        <header className="section-head">
          <div className="section-head-text">
            <h1>Calendar</h1>
            <p className="page-lead">What’s coming up, for one or both of you.</p>
          </div>
          <div className="section-head-art">
            <CalendarArt />
          </div>
        </header>
        <div className="subnav-row">
          <nav className="subnav" aria-label="Calendar view">
            <button className={`subnav-item ${view !== 'upcoming' ? 'active' : ''}`} aria-pressed={view !== 'upcoming'} onClick={() => setView('month')}>
              <CalendarDays size={18} aria-hidden /> Month
            </button>
            <button className={`subnav-item ${view === 'upcoming' ? 'active' : ''}`} aria-pressed={view === 'upcoming'} onClick={() => setView('upcoming')}>
              <List size={18} aria-hidden /> Upcoming
            </button>
          </nav>
          <button className="btn primary add-btn" onClick={() => setAdding({ startsOn: view === 'upcoming' ? today : day })} disabled={!cal.online}>
            <Plus size={18} aria-hidden /> Add an event
          </button>
        </div>

        <ListToolbar activeFilters={activeFilters} onClearFilters={clearFilters}>
          <label className="field inline">
            <span>For</span>
            <select value={forWhom} onChange={(e) => setForWhom(e.target.value)}>
              <option value="">Anyone</option>
              <option value="mine">Mine (and both of us)</option>
              <option value="partner">Partner’s</option>
              <option value="both">Both of us only</option>
            </select>
          </label>
          <label className="field inline">
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as EventCategory | '')}>
              <option value="">Any category</option>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={showTasks === 'on'} onChange={(e) => setShowTasks(e.target.checked ? 'on' : 'off')} />
            <span>Show tasks’ due dates</span>
          </label>
        </ListToolbar>

        {!cal.loaded ? (
          <Loading label="Loading the calendar" />
        ) : view === 'upcoming' ? (
          <Upcoming byDay={byDay} tasksByDay={tasksByDay} from={from} to={to} today={today} onOpen={open} />
        ) : (
          <div className="cal-month">
            <section className="cal-grid-wrap" aria-label={monthLabel(month)}>
              <div className="cal-month-bar">
                <button className="icon-btn" onClick={() => goMonth(-1)} aria-label="Previous month">
                  <ChevronLeft size={22} />
                </button>
                <h2>{monthLabel(month)}</h2>
                <button className="icon-btn" onClick={() => goMonth(1)} aria-label="Next month">
                  <ChevronRight size={22} />
                </button>
                <span className="spacer" />
                <button className="btn small ghost" onClick={goToday} disabled={day === today && month === monthOf(today)}>
                  Today
                </button>
              </div>
              <div className="cal-grid" role="grid" aria-label={`${monthLabel(month)}, pick a day`}>
                {WEEKDAYS.map((w) => (
                  <span key={w} className="cal-weekday" role="columnheader">
                    {w}
                  </span>
                ))}
                {grid.map((d) => {
                  const list = byDay.get(d) ?? []
                  const dueTasks = tasksByDay.get(d) ?? []
                  const count = list.length + dueTasks.length
                  return (
                    <button
                      key={d}
                      role="gridcell"
                      className={`cal-day ${monthOf(d) !== month ? 'other-month' : ''} ${d === today ? 'is-today' : ''} ${d === day ? 'is-selected' : ''}`}
                      aria-selected={d === day}
                      aria-label={`${dayHeading(d, today)}${count ? `, ${count} ${count === 1 ? 'item' : 'items'}` : ''}`}
                      onClick={() => pickDay(d)}
                    >
                      <span className="cal-day-num">{Number(d.slice(8))}</span>
                      <span className="cal-day-items" aria-hidden>
                        {list.slice(0, 3).map((o) => (
                          <span key={o.event.id + o.start} className="cal-chip" style={{ ['--cat' as string]: categoryOf(o.event.category).color }}>
                            <span className="cal-chip-text">{o.event.title}</span>
                          </span>
                        ))}
                        {dueTasks.length > 0 && list.length < 3 && (
                          <span className="cal-chip cal-chip-task">
                            <span className="cal-chip-text">
                              {dueTasks.length} {dueTasks.length === 1 ? 'task' : 'tasks'}
                            </span>
                          </span>
                        )}
                        {count > 3 && <span className="cal-more">+{count - 3}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
            <section className="cal-agenda" aria-label={dayHeading(day, today)}>
              <div className="cal-agenda-head">
                <h2>{dayHeading(day, today)}</h2>
                <button className="btn small" onClick={() => setAdding({ startsOn: day })} disabled={!cal.online}>
                  <Plus size={16} aria-hidden /> Add
                </button>
              </div>
              <DayList day={day} list={byDay.get(day) ?? []} dueTasks={tasksByDay.get(day) ?? []} onOpen={open} emptyText="Nothing planned." />
            </section>
          </div>
        )}
      </div>
      {id && (
        <div className="detail-host">
          <EventDetail key={id} eventId={id} onClose={close} />
        </div>
      )}
      <EventDialog open={!!adding} onClose={() => setAdding(null)} initial={adding ?? undefined} onAdded={open} />
    </div>
  )
}

function Upcoming({
  byDay,
  tasksByDay,
  from,
  to,
  today,
  onOpen,
}: {
  byDay: Map<string, Occurrence[]>
  tasksByDay: Map<string, Task[]>
  from: string
  to: string
  today: string
  onOpen(id: string): void
}) {
  const days: string[] = []
  for (let d = from; d <= to; d = addDaysISO(d, 1)) if (byDay.has(d) || tasksByDay.has(d)) days.push(d)
  if (days.length === 0) {
    return (
      <EmptyState art={<CalendarArt />} title="Nothing coming up">
        Nothing in the next two months. Add an event, or switch to Month to look further ahead.
      </EmptyState>
    )
  }
  return (
    <div className="cal-upcoming">
      {days.map((d) => (
        <section key={d} className="cal-upcoming-day" aria-label={dayHeading(d, today)}>
          <h2 className="group-title">{dayHeading(d, today)}</h2>
          <DayList day={d} list={byDay.get(d) ?? []} dueTasks={tasksByDay.get(d) ?? []} onOpen={onOpen} />
        </section>
      ))}
      <p className="muted small">Showing the next {UPCOMING_DAYS} days.</p>
    </div>
  )
}

/** One day's events (and tasks due), in order. */
function DayList({ day, list, dueTasks, onOpen, emptyText }: { day: string; list: Occurrence[]; dueTasks: Task[]; onOpen(id: string): void; emptyText?: string }) {
  const { memberById, user } = useSession()
  if (list.length === 0 && dueTasks.length === 0) return emptyText ? <p className="muted">{emptyText}</p> : null
  return (
    <ul className="task-list cal-list">
      {list.map((o) => {
        const forWhom = memberById(o.event.forUser)
        return (
          <li key={o.event.id + o.start} className="task-item cal-item" style={{ ['--cat' as string]: categoryOf(o.event.category).color }}>
            <button className="task-open" onClick={() => onOpen(o.event.id)}>
              <strong>{o.event.title}</strong>
              <span className="task-meta">
                <span>{timeLabel(o, day)}</span>
                {o.event.location && <span>{o.event.location}</span>}
                {forWhom && (
                  <span className="task-for">
                    <PixelAvatar avatar={forWhom.avatar} size={18} /> {forWhom.userId === user?.id ? 'You' : forWhom.displayName}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
      {dueTasks.map((t) => (
        <li key={t.id} className="task-item cal-task">
          <TaskCheck task={t} />
          <Link className="task-open" to={`/household/tasks/open?t=${encodeURIComponent(t.id)}`}>
            <strong>{t.title}</strong>
            <span className="task-meta">Task due</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
