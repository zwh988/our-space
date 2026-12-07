import { useState } from 'react'
import { Archive, ArchiveRestore, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import type { BudgetCategory, GoalColor, GoalEntry, SavingsGoal } from '../lib/types'
import { EXPENSE_CATEGORIES } from '../lib/expenses'
import { budgetChanges, budgetFor, GOAL_COLORS, goalColor, goalEntries, goalProgress } from '../lib/budgets'
import { formatMoney, moneyInput, parseMoney } from '../lib/money'
import { formatDate, monthLabel, todayISO } from '../lib/format'
import { useBudgets } from '../state/Budgets'
import { useSession } from '../state/Session'
import { ConfirmDialog, Dialog, useOnOpen } from './Dialog'

/** Null for empty, NaN when it isn't an amount. */
const cents = (v: string) => parseMoney(v)
const bad = (c: number | null) => c !== null && (Number.isNaN(c) || c <= 0)

const ROWS: { key: BudgetCategory; label: string }[] = [{ key: 'total', label: 'Overall (optional)' }, ...EXPENSE_CATEGORIES.map((c) => ({ key: c.key, label: c.label }))]

/** Edit every category's budget at once; changes apply from `month` on. */
export function BudgetsDialog({ open, onClose, month }: { open: boolean; onClose(): void; month: string }) {
  const b = useBudgets()
  const [values, setValues] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  useOnOpen(open, () => setValues(Object.fromEntries(ROWS.map((r) => [r.key, moneyInput(budgetFor(b.data.budgets, r.key, month))]))))
  const parsed = Object.fromEntries(ROWS.map((r) => [r.key, cents(values[r.key] ?? '')])) as Record<BudgetCategory, number | null>
  const wrong = ROWS.filter((r) => bad(parsed[r.key]))
  const changes = wrong.length ? [] : budgetChanges(b.data.budgets, month, parsed)
  const save = async () => {
    setBusy(true)
    const done = await b.setBudgets(month, changes)
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title="Monthly budgets">
      <div className="place-form">
        <p className="muted small budget-form-lead">
          From <strong>{monthLabel(month)}</strong> on, every month until you change them. Leave a category blank for no budget.
        </p>
        <div className="budget-fields">
          {ROWS.map((r) => (
            <label key={r.key} className={`field budget-field ${r.key === 'total' ? 'budget-field-total' : ''}`}>
              <span>{r.label}</span>
              <input
                inputMode="decimal"
                value={values[r.key] ?? ''}
                onChange={(e) => setValues((v) => ({ ...v, [r.key]: e.target.value }))}
                placeholder={r.key === 'total' ? 'Sum of categories' : 'No budget'}
                aria-invalid={bad(parsed[r.key])}
              />
            </label>
          ))}
        </div>
        {wrong.length > 0 && <small className="form-error">Check the amount for {wrong.map((r) => r.label.replace(' (optional)', '')).join(', ')}.</small>}
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || wrong.length > 0 || changes.length === 0 || !b.online}>
            {busy ? 'Saving…' : 'Save budgets'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/** Add or edit a savings goal. */
export function GoalDialog({ open, onClose, goal }: { open: boolean; onClose(): void; goal?: SavingsGoal }) {
  const b = useBudgets()
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [start, setStart] = useState('')
  const [color, setColor] = useState<GoalColor>('sun')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useOnOpen(open, () => {
    setName(goal?.name ?? '')
    setTarget(moneyInput(goal?.targetCents ?? null))
    setTargetDate(goal?.targetDate ?? '')
    setStart(goal?.startCents ? moneyInput(goal.startCents) : '')
    setColor(goal?.color ?? 'sun')
    setNote(goal?.note ?? '')
  })
  const t = cents(target)
  const s = cents(start)
  const problem = !name.trim()
    ? 'Give the goal a name.'
    : t === null || Number.isNaN(t) || t <= 0
      ? 'Enter the target amount.'
      : s !== null && Number.isNaN(s)
        ? 'Check the amount already saved.'
        : null
  const save = async () => {
    setBusy(true)
    const input = { name: name.trim(), targetCents: t!, targetDate: targetDate || null, startCents: s ?? 0, color, note: note.trim() || null, archived: goal?.archived ?? false }
    const done = goal ? await b.updateGoal(goal, input) : await b.addGoal(input)
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title={goal ? 'Edit goal' : 'New savings goal'}>
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="e.g. Wedding, Mortgage deposit" />
          </label>
          <div className="event-when">
            <label className="field">
              <span>Target</span>
              <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span>By (optional)</span>
              <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Already saved (optional)</span>
            <input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} placeholder="0.00" />
          </label>
          <fieldset className="field goal-colors">
            <legend>Colour</legend>
            <div className="chip-row" role="radiogroup" aria-label="Colour">
              {GOAL_COLORS.map((c) => (
                <button key={c.key} type="button" role="radio" aria-checked={color === c.key} aria-label={c.label} className={`goal-swatch ${color === c.key ? 'on' : ''}`} style={{ background: c.color }} onClick={() => setColor(c.key)} />
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>Note (optional)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} />
          </label>
          {problem && (name.trim() || target.trim()) && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !b.online}>
            {busy ? 'Saving…' : goal ? 'Save' : 'Add goal'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/** Put money into a goal, or take some out. */
export function EntryDialog({ goal, out, onClose }: { goal: SavingsGoal | null; out: boolean; onClose(): void }) {
  const b = useBudgets()
  const { me, partner } = useSession()
  const [amount, setAmount] = useState('')
  const [person, setPerson] = useState('')
  const [on, setOn] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useOnOpen(!!goal, () => {
    setAmount('')
    setPerson(me?.userId ?? '')
    setOn(todayISO())
    setNote('')
  })
  if (!goal || !me) return null
  const a = cents(amount)
  const problem = a === null || Number.isNaN(a) || a <= 0 ? 'Enter the amount.' : !on ? 'Pick a date.' : null
  const save = async () => {
    setBusy(true)
    const done = await b.addEntry({ goalId: goal.id, amountCents: out ? -a! : a!, person, addedOn: on, note: note.trim() || null })
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Dialog open onClose={onClose} title={out ? `Take out of ${goal.name}` : `Add to ${goal.name}`}>
      <div className="place-form">
        <div className="place-fields">
          {partner && (
            <div className="chip-row" role="radiogroup" aria-label={out ? 'Who took it out' : 'Who put it in'}>
              {[me, partner].map((m) => (
                <button key={m.userId} type="button" role="radio" aria-checked={person === m.userId} className={`when-chip ${person === m.userId ? 'on' : ''}`} onClick={() => setPerson(m.userId)}>
                  {m.userId === me.userId ? 'Me' : m.displayName}
                </button>
              ))}
            </div>
          )}
          <div className="event-when">
            <label className="field">
              <span>Amount</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={on} max={todayISO()} onChange={(e) => setOn(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Note (optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder={out ? 'e.g. Venue deposit' : 'e.g. December savings'} />
          </label>
          {problem && amount.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !b.online}>
            {busy ? 'Saving…' : out ? 'Take out' : 'Add'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/** A goal's progress and history, with its actions. */
export function GoalDetail({ goal, onClose, onEdit, onEntry }: { goal: SavingsGoal | null; onClose(): void; onEdit(g: SavingsGoal): void; onEntry(g: SavingsGoal, out: boolean): void }) {
  const b = useBudgets()
  const { memberById, user } = useSession()
  const [confirm, setConfirm] = useState<'goal' | GoalEntry | null>(null)
  if (!goal) return null
  const today = todayISO()
  const p = goalProgress(goal, b.data.entries, today)
  const entries = goalEntries(b.data.entries, goal.id)
  const name = (id: string) => (id === user?.id ? 'You' : (memberById(id)?.displayName ?? 'Someone'))
  return (
    <>
      <Dialog open onClose={onClose} title={goal.name} className="goal-detail-dialog">
        <div className="goal-detail">
          <GoalBar goal={goal} percent={p.percent} />
          <p className="goal-figures">
            <strong>{formatMoney(p.saved)}</strong> of {formatMoney(goal.targetCents)} · {p.percent}%
          </p>
          <PaceLine goal={goal} today={today} />
          {goal.note && <p className="goal-note">{goal.note}</p>}
          <div className="goal-actions">
            <button className="btn primary" onClick={() => onEntry(goal, false)} disabled={!b.online}>
              <Plus size={18} aria-hidden /> Add money
            </button>
            <button className="btn" onClick={() => onEntry(goal, true)} disabled={!b.online}>
              <Minus size={18} aria-hidden /> Take out
            </button>
            <button className="btn ghost" onClick={() => onEdit(goal)} disabled={!b.online}>
              <Pencil size={16} aria-hidden /> Edit
            </button>
            <button className="btn ghost" onClick={() => void b.updateGoal(goal, { ...goal, archived: !goal.archived }, goal.archived ? 'Goal restored' : 'Goal archived')} disabled={!b.online}>
              {goal.archived ? <ArchiveRestore size={16} aria-hidden /> : <Archive size={16} aria-hidden />} {goal.archived ? 'Restore' : 'Archive'}
            </button>
            <button className="btn ghost danger" onClick={() => setConfirm('goal')} disabled={!b.online}>
              <Trash2 size={16} aria-hidden /> Delete
            </button>
          </div>
          <h3 className="goal-history-title">History</h3>
          <ul className="goal-history">
            {entries.map((e) => (
              <li key={e.id}>
                <span>
                  <strong className={e.amountCents < 0 ? 'goal-out' : 'goal-in'}>{e.amountCents < 0 ? `−${formatMoney(-e.amountCents)}` : `+${formatMoney(e.amountCents)}`}</strong> {name(e.person)}
                  <small className="muted">
                    {' '}
                    · {formatDate(e.addedOn, { day: 'numeric', month: 'short', year: 'numeric' })}
                    {e.note ? ` · ${e.note}` : ''}
                  </small>
                </span>
                <button className="icon-btn" aria-label={`Remove ${formatMoney(Math.abs(e.amountCents))} from ${formatDate(e.addedOn)}`} onClick={() => setConfirm(e)} disabled={!b.online}>
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
            {goal.startCents > 0 && (
              <li>
                <span>
                  <strong className="goal-in">{formatMoney(goal.startCents)}</strong> already saved when the goal was set up
                </span>
              </li>
            )}
            {entries.length === 0 && goal.startCents === 0 && <li className="muted">Nothing put in yet.</li>}
          </ul>
        </div>
      </Dialog>
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'goal' ? `Delete “${goal.name}”?` : 'Remove this entry?'}
        body={confirm === 'goal' ? 'The goal and its whole history are deleted for both of you.' : 'The amount saved changes for both of you.'}
        confirmLabel={confirm === 'goal' ? 'Delete' : 'Remove'}
        danger
        onConfirm={async () => {
          if (confirm === 'goal') {
            if (await b.deleteGoal(goal)) onClose()
          } else if (confirm) await b.deleteEntry(confirm)
          setConfirm(null)
        }}
      />
    </>
  )
}

export function GoalBar({ goal, percent }: { goal: SavingsGoal; percent: number }) {
  return (
    <span className="goal-bar" role="progressbar" aria-label={`${goal.name}: ${percent}% saved`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${percent}%`, background: goalColor(goal.color) }} />
    </span>
  )
}

/** "$1,200 a month to get there by June 2028 · On track". */
export function PaceLine({ goal, today }: { goal: SavingsGoal; today: string }) {
  const b = useBudgets()
  const p = goalProgress(goal, b.data.entries, today)
  if (p.reached) return <p className="goal-pace on">Reached. Well done!</p>
  if (p.perMonth === null) return <p className="goal-pace">{formatMoney(p.left)} to go</p>
  const by = formatDate(goal.targetDate, { month: 'long', year: 'numeric' })
  const late = goal.targetDate! < today
  return (
    <p className={`goal-pace ${p.onTrack === true ? 'on' : p.onTrack === false || late ? 'behind' : ''}`}>
      {late ? `${formatMoney(p.left)} to go; the target date (${by}) has passed` : `${formatMoney(p.perMonth)} a month to get there by ${by}`}
      {!late && p.onTrack !== null && <> · {p.onTrack ? 'On track' : `Behind (about ${formatMoney(Math.max(0, p.averagePerMonth!))} a month so far)`}</>}
    </p>
  )
}
