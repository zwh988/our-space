import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { Task, TaskCompletion, TaskData, TaskInput } from '../lib/types'
import { todayISO } from '../lib/format'
import { useSession } from './Session'
import { useToast } from './Toasts'
import { useHouseholdData } from './householdData'

/** Tasks state: shared to-dos and household reminders, and every time one was ticked off. */
interface TasksState {
  data: TaskData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  task(id: string): Task | undefined
  /** Newest first. */
  completions(taskId: string): TaskCompletion[]

  /** Returns the new task id, or null when it failed. */
  addTask(input: TaskInput): Promise<string | null>
  updateTask(task: Task, input: TaskInput): Promise<boolean>
  deleteTask(task: Task): Promise<boolean>
  /** Ticks a task off, with an Undo button in the toast. */
  complete(task: Task): Promise<boolean>
  /** Undoes the task's latest tick: reopens a one-off, or puts a repeat's due date back. */
  undo(task: Task): Promise<boolean>
}

const EMPTY: TaskData = { tasks: [], completions: [] }
const Ctx = createContext<TasksState | null>(null)

export function TasksProvider({ children }: { children: ReactNode }) {
  const { membership } = useSession()
  const toast = useToast()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<TaskData>({
    hid,
    cachePrefix: 'our-space-tasks-',
    empty: EMPTY,
    load: backend.loadTasks,
    subscribe: backend.subscribeTasks,
  })

  const index = useMemo(() => {
    const byId = new Map(data.tasks.map((t) => [t.id, t]))
    const done = new Map<string, TaskCompletion[]>()
    for (const c of data.completions) done.set(c.taskId, [...(done.get(c.taskId) ?? []), c])
    for (const list of done.values()) list.sort((a, b) => b.doneAt.localeCompare(a.doneAt) || b.id.localeCompare(a.id))
    return { byId, done }
  }, [data])

  const ok = (r: { ok: boolean }) => r.ok

  const undoCompletion = async (task: Task, completionId: string) => {
    const r = await write(() => backend.undoTaskCompletion(completionId))
    if (!r.ok) return false
    if (!r.value) toast.error('Someone ticked it again since; nothing was undone.')
    else toast.ok(task.repeatUnit ? 'Undone' : `Reopened “${task.title}”`)
    return r.value
  }

  const value: TasksState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    task: (id) => index.byId.get(id),
    completions: (id) => index.done.get(id) ?? [],

    addTask: async (input) => {
      const r = await write(() => backend.addTask(hid!, input), `Added “${input.title}”`)
      return r.ok ? r.value : null
    },
    updateTask: async (task, input) => ok(await write(() => backend.updateTask(task.id, input, input.dueOn !== task.dueOn), 'Task updated')),
    deleteTask: async (task) => ok(await write(() => backend.deleteTask(task.id), `Removed “${task.title}”`)),
    complete: async (task) => {
      const r = await write(() => backend.completeTask(task.id, task.dueOn, todayISO()))
      if (!r.ok) return false
      if (!r.value) {
        toast.error('Already ticked off (or just changed). Have another look.')
        return false
      }
      toast.ok(task.repeatUnit ? `Done for now: “${task.title}”` : `Done: “${task.title}”`, {
        label: 'Undo',
        run: () => void undoLatest(task.id),
      })
      return true
    },
    undo: async (task) => {
      const latest = index.done.get(task.id)?.[0]
      return latest ? undoCompletion(task, latest.id) : false
    },
  }

  // The toast's Undo is pressed after the data has refreshed, so it asks the backend for the latest tick.
  async function undoLatest(taskId: string) {
    if (!hid) return
    const fresh = await backend.loadTasks(hid).catch(() => null)
    const task = fresh?.tasks.find((t) => t.id === taskId)
    const latest = fresh?.completions.filter((c) => c.taskId === taskId).sort((a, b) => b.doneAt.localeCompare(a.doneAt) || b.id.localeCompare(a.id))[0]
    if (task && latest) await undoCompletion(task, latest.id)
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTasks(): TasksState {
  const c = useContext(Ctx)
  if (!c) throw new Error('TasksProvider missing')
  return c
}
