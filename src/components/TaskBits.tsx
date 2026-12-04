import { useState } from 'react'
import { Check, Repeat } from 'lucide-react'
import type { Task } from '../lib/types'
import { dueGroup, dueLabel, repeatLabel } from '../lib/tasks'
import { formatDate, todayISO } from '../lib/format'
import { useTasks } from '../state/Tasks'
import { useSession } from '../state/Session'
import { PixelAvatar } from './PixelAvatar'

/** The round tick box: ticks an open task off, or reopens a done one. 44 px touch target. */
export function TaskCheck({ task }: { task: Task }) {
  const tasks = useTasks()
  const [busy, setBusy] = useState(false)
  const done = !!task.doneAt
  return (
    <button
      type="button"
      className={`task-check ${done ? 'done' : ''}`}
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Reopen “${task.title}”` : `Tick off “${task.title}”`}
      disabled={busy || !tasks.online}
      onClick={async () => {
        setBusy(true)
        if (done) await tasks.undo(task)
        else await tasks.complete(task)
        setBusy(false)
      }}
    >
      <span className="task-check-box" aria-hidden>
        {done && <Check size={18} strokeWidth={3} />}
      </span>
    </button>
  )
}

/** "Overdue · 2 Dec · Every week" plus the avatar of who it's for. */
export function TaskMeta({ task }: { task: Task }) {
  const { memberById, user } = useSession()
  const today = todayISO()
  const forWhom = memberById(task.forUser)
  const doneBy = memberById(task.doneBy)
  const overdue = !task.doneAt && dueGroup(task.dueOn, today) === 'overdue'
  return (
    <span className="task-meta">
      {task.doneAt ? (
        <span>
          Done {formatDate(task.doneAt, { day: 'numeric', month: 'short' })}
          {doneBy ? ` · by ${doneBy.userId === user?.id ? 'you' : doneBy.displayName}` : ''}
        </span>
      ) : (
        <span className={overdue ? 'task-overdue' : ''}>{dueLabel(task.dueOn, today)}</span>
      )}
      {task.repeatUnit && (
        <span className="task-repeat">
          <Repeat size={14} aria-hidden /> {repeatLabel(task.repeatUnit, task.repeatEvery)}
        </span>
      )}
      {forWhom && (
        <span className="task-for">
          <PixelAvatar avatar={forWhom.avatar} size={18} /> {forWhom.userId === user?.id ? 'You' : forWhom.displayName}
        </span>
      )}
    </span>
  )
}
