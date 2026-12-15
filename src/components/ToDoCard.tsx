import { Link, useNavigate } from 'react-router-dom'
import { addDaysISO, compareByDue, matchesFor } from '../lib/tasks'
import { todayISO } from '../lib/format'
import { useTasks } from '../state/Tasks'
import { useSession } from '../state/Session'
import { TaskCheck, TaskMeta } from './TaskBits'

/** Home's "To do": my open tasks and either-of-us ones that are overdue or due in the next 7 days. Hidden when there are none. */
export function ToDoCard() {
  const tasks = useTasks()
  const { user } = useSession()
  const nav = useNavigate()
  const weekAhead = addDaysISO(todayISO(), 7)
  const toDo = tasks.data.tasks.filter((t) => !t.doneAt && t.dueOn && t.dueOn <= weekAhead && matchesFor(t, 'mine', user?.id)).sort(compareByDue)
  if (toDo.length === 0) return null
  return (
    <section className="card to-do">
      <div className="card-head">
        <h2>To do</h2>
        <Link to="/household/tasks/open?for=mine" className="link">
          All tasks
        </Link>
      </div>
      <ul className="task-list compact">
        {toDo.slice(0, 5).map((t) => (
          <li key={t.id} className="task-item">
            <TaskCheck task={t} />
            <button className="task-open" onClick={() => nav(`/household/tasks/open?t=${t.id}`)}>
              <strong>{t.title}</strong>
              <TaskMeta task={t} />
            </button>
          </li>
        ))}
      </ul>
      {toDo.length > 5 && <p className="muted small">and {toDo.length - 5} more this week</p>}
    </section>
  )
}
