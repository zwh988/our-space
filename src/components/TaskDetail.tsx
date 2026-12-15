import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, Pencil, Repeat, RotateCcw, Trash2, Undo2, X } from 'lucide-react'
import type { Task } from '../lib/types'
import { formatDate, todayISO } from '../lib/format'
import { daysBetween, dueGroup, dueLabel, repeatLabel } from '../lib/tasks'
import { useTasks } from '../state/Tasks'
import { useSession } from '../state/Session'
import { ConfirmDialog } from './Dialog'
import { PixelAvatar } from './PixelAvatar'
import { ChecklistArt } from './Illustrations'
import { TaskDialog } from './TaskForm'

/** Task detail: a side panel on wide screens, a full-screen sheet on narrow ones (CSS). */
export function TaskDetail({ taskId, onClose }: { taskId: string; onClose(): void }) {
  const tasks = useTasks()
  const task = tasks.task(taskId)

  useEffect(() => {
    // Escape closes the detail, unless a dialog is open on top of it: then Escape is the dialog's.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside className="detail" aria-label="Task details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{task?.title ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {task ? (
          <TaskBody key={task.id} task={task} onGone={onClose} />
        ) : (
          <div className="empty-state">
            <div className="empty-art">
              <ChecklistArt label="" />
            </div>
            <h3>{tasks.loaded ? 'This task isn’t here any more' : 'Loading…'}</h3>
          </div>
        )}
      </div>
    </aside>
  )
}

function TaskBody({ task, onGone }: { task: Task; onGone(): void }) {
  const tasks = useTasks()
  const { memberById, user } = useSession()
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const history = tasks.completions(task.id)
  const today = todayISO()
  const name = (id: string | null) => {
    const m = memberById(id)
    return m ? (m.userId === user?.id ? 'you' : m.displayName) : 'someone'
  }
  const forWhom = memberById(task.forUser)
  const adder = memberById(task.addedBy)
  const isDone = !!task.doneAt

  // Keep the list behind the detail on the task's own tab: ticking a one-off moves it to Done.
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const tab = pathname.endsWith('/done') ? 'done' : pathname.endsWith('/open') ? 'open' : null
    const want = isDone ? 'done' : 'open'
    if (tab && tab !== want) navigate(`/household/tasks/${want}?t=${encodeURIComponent(task.id)}`, { replace: true })
  }, [isDone, pathname, navigate, task.id])

  const run = async (fn: () => Promise<boolean>) => {
    setBusy(true)
    await fn()
    setBusy(false)
  }

  const overdue = !isDone && dueGroup(task.dueOn, today) === 'overdue'
  // "Due Friday" also gets its date.
  const days = task.dueOn ? daysBetween(today, task.dueOn) : null
  const weekday = days !== null && days >= 2 && days < 7

  return (
    <>
      <div className="place-hero place-hero-empty">
        <ChecklistArt label="" />
      </div>

      <div className="detail-head no-poster">
        <h2>{task.title}</h2>
        {task.repeatUnit && (
          <p className="detail-meta">
            <Repeat size={15} aria-hidden /> {repeatLabel(task.repeatUnit, task.repeatEvery)}
          </p>
        )}
      </div>

      <div className="detail-status">
        {isDone ? (
          <span className="status-pill status-watched">
            <CheckCircle2 size={16} aria-hidden /> Done by {name(task.doneBy)} · {formatDate(task.doneAt)}
          </span>
        ) : (
          <span className={`status-pill ${overdue ? 'status-overdue' : 'status-list'}`}>
            <Clock size={16} aria-hidden /> {dueLabel(task.dueOn, today)}
            {weekday ? ` · ${formatDate(task.dueOn, { day: 'numeric', month: 'short' })}` : ''}
          </span>
        )}
      </div>

      <div className="detail-actions">
        {isDone ? (
          <button className="btn primary" disabled={busy || !tasks.online} onClick={() => void run(() => tasks.undo(task))}>
            <RotateCcw size={18} aria-hidden /> Reopen
          </button>
        ) : (
          <button className="btn primary" disabled={busy || !tasks.online} onClick={() => void run(() => tasks.complete(task))}>
            <CheckCircle2 size={18} aria-hidden /> {task.repeatUnit ? 'Done for this time' : 'Mark done'}
          </button>
        )}
        <button className="btn ghost" disabled={!tasks.online} onClick={() => setEditOpen(true)}>
          <Pencil size={18} aria-hidden /> Edit
        </button>
      </div>

      <dl className="task-facts">
        <dt>For</dt>
        <dd>
          {forWhom ? (
            <>
              <PixelAvatar avatar={forWhom.avatar} size={20} /> {forWhom.userId === user?.id ? `You (${forWhom.displayName})` : forWhom.displayName}
            </>
          ) : (
            'Either of us'
          )}
        </dd>
        <dt>Added</dt>
        <dd>
          by {adder ? (adder.userId === user?.id ? 'you' : adder.displayName) : 'someone'}, {formatDate(task.createdAt)}
        </dd>
      </dl>

      {task.notes && <p className="overview place-notes">{task.notes}</p>}

      {task.repeatUnit && (
        <>
          <h3 className="section-title">Done so far</h3>
          {history.length === 0 ? (
            <p className="muted small">Each time you tick it off, it shows up here.</p>
          ) : (
            <ul className="watch-history">
              {history.slice(0, 8).map((c, i) => (
                <li key={c.id} className="watch-row">
                  <CheckCircle2 size={16} aria-hidden />
                  <span className="watch-date">{formatDate(c.doneAt, { day: 'numeric', month: 'short' })}</span>
                  <span className="watch-who">
                    by {name(c.doneBy)}
                    {c.dueOn ? ` · was due ${formatDate(c.dueOn, { day: 'numeric', month: 'short' })}` : ''}
                  </span>
                  <span className="spacer" />
                  {i === 0 && (
                    <button className="btn small ghost" disabled={busy || !tasks.online} onClick={() => void run(() => tasks.undo(task))}>
                      <Undo2 size={16} aria-hidden /> Undo
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className="detail-danger">
        <button className="btn ghost danger-text" disabled={!tasks.online} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} aria-hidden /> Delete this task
        </button>
      </div>

      <TaskDialog open={editOpen} onClose={() => setEditOpen(false)} task={task} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this task?"
        body={`“${task.title}” will be deleted for both of you${task.repeatUnit ? ', with its history' : ''}. This can’t be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (await tasks.deleteTask(task)) onGone()
        }}
      />
    </>
  )
}
