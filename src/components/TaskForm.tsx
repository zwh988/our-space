import { useState } from 'react'
import type { RepeatUnit, Task, TaskInput } from '../lib/types'
import { REPEAT_UNITS, unitWord } from '../lib/tasks'
import { useTasks } from '../state/Tasks'
import { useSession } from '../state/Session'
import { Dialog, useOnOpen } from './Dialog'
import { DuePicker, useDue } from './WhenPicker'

const REPEAT_NAMES: Record<RepeatUnit, string> = { day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' }

const BLANK: TaskInput = { title: '', notes: null, dueOn: null, forUser: null, repeatUnit: null, repeatEvery: 1 }

/** Add or edit a task: title, due date, who it's for, repeat and notes. */
export function TaskDialog({ open, onClose, task, onAdded }: { open: boolean; onClose(): void; task?: Task; onAdded?(taskId: string): void }) {
  const tasks = useTasks()
  const { me, partner } = useSession()
  const [form, setForm] = useState<TaskInput>(task ?? BLANK)
  const [busy, setBusy] = useState(false)
  const due = useDue()
  // A done one-off can't be turned into a repeat; reopen it first.
  const canRepeat = !task?.doneAt

  useOnOpen(open, () => {
    setForm(task ?? BLANK)
    due.reset(task?.dueOn ?? null)
  })

  const set = (patch: Partial<TaskInput>) => setForm((prev) => ({ ...prev, ...patch }))
  const repeatUnit = due.value && canRepeat ? form.repeatUnit : null
  const every = Math.min(365, Math.max(1, Math.round(form.repeatEvery) || 1))
  const valid = !!form.title.trim() && due.valid

  const save = async () => {
    const input: TaskInput = {
      title: form.title.trim(),
      notes: form.notes?.trim() || null,
      dueOn: due.value,
      forUser: form.forUser,
      repeatUnit,
      repeatEvery: repeatUnit ? every : 1,
    }
    setBusy(true)
    if (task) {
      const ok = await tasks.updateTask(task, input)
      setBusy(false)
      if (ok) onClose()
    } else {
      const id = await tasks.addTask(input)
      setBusy(false)
      if (id) {
        onClose()
        onAdded?.(id)
      }
    }
  }

  const forChoices: [string | null, string][] = [[null, 'Either of us']]
  if (me) forChoices.push([me.userId, 'Me'])
  if (partner) forChoices.push([partner.userId, partner.displayName])

  return (
    <Dialog open={open} onClose={onClose} title={task ? 'Edit task' : 'Add a task'} className="dialog-place">
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>Task</span>
            <input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={200} required placeholder="e.g. Put the bins out" />
          </label>
          <div className="field">
            <span>Due</span>
            <DuePicker d={due} />
          </div>
          <div className="field">
            <span>For</span>
            <div className="chip-row" role="radiogroup" aria-label="Who it’s for">
              {forChoices.map(([id, text]) => (
                <button key={id ?? 'either'} type="button" role="radio" aria-checked={form.forUser === id} className={`when-chip ${form.forUser === id ? 'on' : ''}`} onClick={() => set({ forUser: id })}>
                  {text}
                </button>
              ))}
            </div>
          </div>
          {canRepeat && (
            <div className="field">
              <span>Repeat</span>
              {due.value ? (
                <div className="repeat-row">
                  <select aria-label="Repeat" value={form.repeatUnit ?? ''} onChange={(e) => set({ repeatUnit: (e.target.value || null) as RepeatUnit | null })}>
                    <option value="">Doesn’t repeat</option>
                    {REPEAT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {REPEAT_NAMES[u]}
                      </option>
                    ))}
                  </select>
                  {form.repeatUnit && (
                    <label className="repeat-every">
                      <span>every</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={365}
                        value={form.repeatEvery}
                        onChange={(e) => set({ repeatEvery: Number(e.target.value) })}
                        aria-label={`Number of ${unitWord(form.repeatUnit, 2)}`}
                      />
                      <span>{unitWord(form.repeatUnit, every)}</span>
                    </label>
                  )}
                </div>
              ) : (
                <p className="muted small">Pick a due date to make it repeat.</p>
              )}
              {repeatUnit && <p className="muted small">Ticking it off moves it to the next date. It never goes to Done.</p>}
            </div>
          )}
          <label className="field">
            <span>Notes (optional)</span>
            <textarea value={form.notes ?? ''} onChange={(e) => set({ notes: e.target.value || null })} rows={2} maxLength={2000} placeholder="Details, where things are, phone numbers…" />
          </label>
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !valid || !tasks.online}>
            {busy ? 'Saving…' : task ? 'Save' : 'Add task'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
