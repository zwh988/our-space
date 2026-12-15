import { useMemo, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { CheckCircle2, ListTodo, Plus } from 'lucide-react'
import type { Task } from '../lib/types'
import { monthKey, monthLabel, todayISO } from '../lib/format'
import { compareByDue, DUE_GROUPS, dueGroup, localDayOf, matchesFor, type ForFilter } from '../lib/tasks'
import { useTasks } from '../state/Tasks'
import { useSession } from '../state/Session'
import { AddedByFilter, ListToolbar, ResultCount } from '../components/ListToolbar'
import { useQueryState, useTaskDetail } from '../state/useParams'
import { TaskDetail } from '../components/TaskDetail'
import { TaskDialog } from '../components/TaskForm'
import { TaskCheck, TaskMeta } from '../components/TaskBits'
import { EmptyState } from '../components/EmptyState'
import { ChecklistArt, Loading } from '../components/Illustrations'

/** Household → Tasks: open and done tasks, with the task detail beside (or over) the list. */
export function TasksLayout() {
  const tasks = useTasks()
  const { id, open, close } = useTaskDetail()
  const [adding, setAdding] = useState(false)
  const done = tasks.data.tasks.filter((t) => t.doneAt).length
  return (
    <div className={`list-detail ${id ? 'has-detail' : ''}`}>
      <div className="list-pane">
        <header className="section-head">
          <div className="section-head-text">
            <h1>Tasks</h1>
            <p className="page-lead">Shared to-dos and household reminders.</p>
          </div>
          <div className="section-head-art">
            <ChecklistArt />
          </div>
        </header>
        <div className="subnav-row">
          <nav className="subnav" aria-label="Tasks">
            <NavLink to="/household/tasks/open" className="subnav-item">
              <ListTodo size={18} aria-hidden /> Open <span className="count">{tasks.data.tasks.length - done}</span>
            </NavLink>
            <NavLink to="/household/tasks/done" className="subnav-item">
              <CheckCircle2 size={18} aria-hidden /> Done <span className="count">{done}</span>
            </NavLink>
          </nav>
          <button className="btn primary add-btn" onClick={() => setAdding(true)} disabled={!tasks.online}>
            <Plus size={18} aria-hidden /> Add a task
          </button>
        </div>
        <Outlet />
      </div>
      {id && (
        <div className="detail-host">
          <TaskDetail key={id} taskId={id} onClose={close} />
        </div>
      )}
      <TaskDialog open={adding} onClose={() => setAdding(false)} onAdded={open} />
    </div>
  )
}

const OPEN_SORTS = { due: 'Due date', new: 'Recently added', title: 'Title A–Z' } as const
const DONE_SORTS = { recent: 'Recently done', title: 'Title A–Z' } as const

interface Group {
  key: string
  label: string
  items: Task[]
}

export function TaskList({ tab }: { tab: 'open' | 'done' }) {
  const tasks = useTasks()
  const { user, partner } = useSession()
  const { open } = useTaskDetail()
  const isDone = tab === 'done'
  const sorts: Record<string, string> = isDone ? DONE_SORTS : OPEN_SORTS
  const [sort, setSort] = useQueryState('sort', isDone ? 'recent' : 'due')
  const [forWhom, setForWhom] = useQueryState('for')
  const [repeat, setRepeat] = useQueryState('repeat')
  const [by, setBy] = useQueryState('by')
  const [doneBy, setDoneBy] = useQueryState('doneby')

  const rows = useMemo(() => tasks.data.tasks.filter((t) => !!t.doneAt === isDone), [tasks.data.tasks, isDone])

  const groups: Group[] = useMemo(() => {
    const today = todayISO()
    const list = rows.filter(
      (t) =>
        matchesFor(t, forWhom as ForFilter, user?.id) &&
        (!repeat || (repeat === 'yes') === !!t.repeatUnit) &&
        (!by || t.addedBy === by) &&
        (!doneBy || t.doneBy === doneBy),
    )
    if (sort === 'title') return [{ key: 'all', label: '', items: list.sort((a, b) => a.title.localeCompare(b.title)) }]
    if (sort === 'new') return [{ key: 'all', label: '', items: list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }]
    if (isDone) {
      // Grouped by the month it was done, newest first.
      list.sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''))
      const byMonth = new Map<string, Task[]>()
      for (const t of list) {
        const k = monthKey(localDayOf(t.doneAt!))
        byMonth.set(k, [...(byMonth.get(k) ?? []), t])
      }
      return [...byMonth].map(([k, items]) => ({ key: k, label: monthLabel(k), items }))
    }
    list.sort(compareByDue)
    return DUE_GROUPS.map((g) => ({ key: g.key, label: g.label, items: list.filter((t) => dueGroup(t.dueOn, today) === g.key) })).filter((g) => g.items.length)
  }, [rows, forWhom, repeat, by, doneBy, sort, isDone, user?.id])

  const shown = groups.reduce((n, g) => n + g.items.length, 0)
  const activeFilters = [forWhom, repeat, by, doneBy].filter(Boolean).length
  const clearFilters = () => {
    setForWhom('')
    setRepeat('')
    setBy('')
    setDoneBy('')
  }

  if (!tasks.loaded) return <Loading label="Loading tasks" />

  if (rows.length === 0) {
    return isDone ? (
      <EmptyState art={<ChecklistArt />} title="Nothing done yet">
        Tick a task off and it lands here. Repeating tasks stay in Open and move to their next date instead.
      </EmptyState>
    ) : (
      <EmptyState art={<ChecklistArt />} title="All clear">
        Nothing to do right now. Add chores, errands and reminders for either of you, with a due date or without.
      </EmptyState>
    )
  }

  return (
    <section>
      <ListToolbar sort={sort} onSort={setSort} sorts={sorts} activeFilters={activeFilters} onClearFilters={clearFilters}>
        <label className="field inline">
          <span>For</span>
          <select value={forWhom} onChange={(e) => setForWhom(e.target.value)}>
            <option value="">Anyone</option>
            <option value="mine">Mine (and either of us)</option>
            {partner && <option value="partner">{partner.displayName}’s</option>}
            <option value="either">Either of us only</option>
          </select>
        </label>
        {isDone ? (
          <DoneByFilter value={doneBy} onChange={setDoneBy} />
        ) : (
          <>
            <label className="field inline">
              <span>Repeats</span>
              <select value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                <option value="">Any</option>
                <option value="yes">Repeating</option>
                <option value="no">One-off</option>
              </select>
            </label>
            <AddedByFilter value={by} onChange={setBy} />
          </>
        )}
      </ListToolbar>

      <ResultCount shown={shown} total={rows.length} one="task" many="tasks" />

      {shown === 0 ? (
        <EmptyState art={<ChecklistArt />} title="No tasks match these filters" />
      ) : (
        groups.map((g) => (
          <div key={g.key} className={`task-group task-group-${g.key}`}>
            {g.label && <h2 className="group-title">{g.label}</h2>}
            <ul className="task-list">
              {g.items.map((t) => (
                <li key={t.id} className={`task-item ${t.doneAt ? 'is-done' : ''}`}>
                  <TaskCheck task={t} />
                  <button className="task-open" onClick={() => open(t.id)}>
                    <strong>{t.title}</strong>
                    <TaskMeta task={t} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

function DoneByFilter({ value, onChange }: { value: string; onChange(v: string): void }) {
  const { me, partner } = useSession()
  return (
    <label className="field inline">
      <span>Done by</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Either of us</option>
        {me && <option value={me.userId}>Me ({me.displayName})</option>}
        {partner && <option value={partner.userId}>{partner.displayName}</option>}
      </select>
    </label>
  )
}
