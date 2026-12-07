import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Goal, Pencil, PiggyBank, Plus, Wallet } from 'lucide-react'
import type { SavingsGoal } from '../lib/types'
import { expenseCategory } from '../lib/expenses'
import { goalColor, goalProgress, groupGoals, leftLabel, monthBudget, monthElapsed } from '../lib/budgets'
import { formatMoney } from '../lib/money'
import { shiftMonth } from '../lib/calendar'
import { monthLabel, todayISO } from '../lib/format'
import { useBudgets } from '../state/Budgets'
import { useExpenses } from '../state/Expenses'
import { useQueryState } from '../state/useParams'
import { EmptyState } from '../components/EmptyState'
import { Loading, PiggyArt } from '../components/Illustrations'
import { BudgetsDialog, EntryDialog, GoalBar, GoalDetail, GoalDialog, PaceLine } from '../components/BudgetForms'

/** The Household page's live card. */
export function BudgetsCard() {
  const b = useBudgets()
  const exp = useExpenses()
  const today = todayISO()
  const mb = monthBudget(b.data.budgets, exp.data.expenses, today.slice(0, 7))
  const over = mb.lines.filter((l) => l.spent > l.budget).length
  const next = groupGoals(b.data.goals, b.data.entries, today).active[0]
  const parts = [
    mb.overall !== null ? `${formatMoney(mb.spent)} of ${formatMoney(mb.overall)} this month` : null,
    over ? `${over} over` : null,
    next ? `${next.name} ${goalProgress(next, b.data.entries, today).percent}%` : null,
  ].filter(Boolean)
  return (
    <Link to="/household/budgets" className="placeholder-card live-card">
      <div className="placeholder-icon" style={{ background: 'var(--pink-soft)' }}>
        <PiggyBank size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>Budgets</h3>
          <ArrowRight size={18} aria-hidden />
        </div>
        <p>Monthly budgets and savings goals.</p>
        <p className="muted small">{parts.length ? parts.join(' · ') : 'Set a monthly budget or a savings goal'}</p>
      </div>
    </Link>
  )
}

/** Household → Budgets: this month's spending against budget, and savings goals. */
export function BudgetsPage() {
  const b = useBudgets()
  const exp = useExpenses()
  const [view, setView] = useQueryState('view', 'month')
  const goals = view === 'goals'
  return (
    <div className="page budgets-page">
      <header className="section-head">
        <div className="section-head-text">
          <h1>Budgets</h1>
          <p className="page-lead">What we spend each month, and what we're saving for.</p>
        </div>
        <div className="section-head-art">
          <PiggyArt />
        </div>
      </header>

      <div className="subnav-row">
        <nav className="subnav" aria-label="Budgets view">
          <button className={`subnav-item ${!goals ? 'active' : ''}`} aria-pressed={!goals} onClick={() => setView('month')}>
            <Wallet size={18} aria-hidden /> Monthly
          </button>
          <button className={`subnav-item ${goals ? 'active' : ''}`} aria-pressed={goals} onClick={() => setView('goals')}>
            <Goal size={18} aria-hidden /> Goals
          </button>
        </nav>
      </div>

      {!b.loaded || !exp.loaded ? <Loading label="Loading budgets" /> : goals ? <Goals /> : <Monthly />}
    </div>
  )
}

function Monthly() {
  const b = useBudgets()
  const exp = useExpenses()
  const today = todayISO()
  const [month, setMonth] = useQueryState('month', today.slice(0, 7))
  const [editing, setEditing] = useState(false)
  const mb = monthBudget(b.data.budgets, exp.data.expenses, month)
  const elapsed = monthElapsed(month, today)
  const nothing = mb.overall === null && mb.lines.length === 0
  return (
    <section className="budget-month" aria-label={`Budget for ${monthLabel(month)}`}>
      <div className="cal-month-bar">
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
          <ChevronLeft size={22} />
        </button>
        <h2>{monthLabel(month)}</h2>
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
          <ChevronRight size={22} />
        </button>
      </div>

      {nothing ? (
        <EmptyState
          art={<PiggyArt />}
          title="No budgets yet"
          action={
            <button className="btn primary" onClick={() => setEditing(true)} disabled={!b.online}>
              <Plus size={18} aria-hidden /> Set budgets
            </button>
          }
        >
          Give each spending category a monthly budget. It repeats every month until you change it, and counts everything in Expenses.
          {mb.spent > 0 && <> So far in {monthLabel(month)}: {formatMoney(mb.spent)} spent.</>}
        </EmptyState>
      ) : (
        <>
          <div className={`budget-overall ${mb.spent > mb.overall! ? 'over' : ''}`}>
            <div className="budget-overall-head">
              <p>
                <strong>{formatMoney(mb.spent)}</strong> of {formatMoney(mb.overall!)}
                <small className="muted">{mb.overallIsSum ? ' (the category budgets added up)' : ''}</small>
              </p>
              <span className={`budget-left ${mb.spent > mb.overall! ? 'over' : ''}`}>{leftLabel(mb.overall!, mb.spent)}</span>
            </div>
            <Bar spent={mb.spent} budget={mb.overall!} elapsed={elapsed} color="var(--ink)" label={`Overall: ${formatMoney(mb.spent)} of ${formatMoney(mb.overall!)}`} />
            {elapsed !== null && (
              <p className="muted small budget-elapsed">
                {Math.round(elapsed * 100)}% of the month gone · the line on each bar marks today
              </p>
            )}
          </div>

          <div className="budget-actions">
            <button className="btn" onClick={() => setEditing(true)} disabled={!b.online}>
              <Pencil size={16} aria-hidden /> Edit budgets
            </button>
          </div>

          {mb.lines.length > 0 && (
            <ul className="budget-lines">
              {mb.lines.map((l) => {
                const c = expenseCategory(l.key)
                const over = l.spent > l.budget
                return (
                  <li key={l.key}>
                    <Link className="budget-line" to={`/household/expenses?cat=${l.key}`}>
                      <span className="budget-line-head">
                        <span className="expense-cat-name">
                          <span className="cat-dot" style={{ background: c.color }} aria-hidden /> {c.label}
                        </span>
                        <span className="budget-line-figures">
                          {formatMoney(l.spent)} <small className="muted">/ {formatMoney(l.budget)}</small>
                        </span>
                      </span>
                      <Bar spent={l.spent} budget={l.budget} elapsed={elapsed} color={c.color} label={`${c.label}: ${formatMoney(l.spent)} of ${formatMoney(l.budget)}`} />
                      <small className={`budget-left ${over ? 'over' : ''}`}>{leftLabel(l.budget, l.spent)}</small>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}

          {mb.unbudgeted.length > 0 && (
            <section className="budget-unbudgeted" aria-label="No budget">
              <h3 className="group-title">No budget</h3>
              <ul>
                {mb.unbudgeted.map((u) => {
                  const c = expenseCategory(u.key)
                  return (
                    <li key={u.key}>
                      <Link to={`/household/expenses?cat=${u.key}`}>
                        <span className="expense-cat-name">
                          <span className="cat-dot" style={{ background: c.color }} aria-hidden /> {c.label}
                        </span>
                        <span>{formatMoney(u.spent)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <BudgetsDialog open={editing} onClose={() => setEditing(false)} month={month} />
    </section>
  )
}

/** Spent vs. budget; past the budget the bar fills and turns red. `elapsed` draws today's mark. */
function Bar({ spent, budget, elapsed, color, label }: { spent: number; budget: number; elapsed: number | null; color: string; label: string }) {
  const over = spent > budget
  const pct = Math.min(100, (spent / budget) * 100)
  return (
    <span className="budget-bar" role="img" aria-label={label}>
      <span className="budget-bar-fill" style={{ width: `${pct}%`, background: over ? 'var(--danger)' : color }} />
      {elapsed !== null && <span className="budget-bar-today" style={{ left: `${elapsed * 100}%` }} aria-hidden />}
    </span>
  )
}

function Goals() {
  const b = useBudgets()
  const today = todayISO()
  const [open, setOpen] = useQueryState('goal')
  const [editing, setEditing] = useState<{ goal?: SavingsGoal } | null>(null)
  const [entry, setEntry] = useState<{ goal: SavingsGoal; out: boolean } | null>(null)
  const groups = groupGoals(b.data.goals, b.data.entries, today)
  const openGoal = open ? (b.goal(open) ?? null) : null
  const add = (
    <button className="btn primary" onClick={() => setEditing({})} disabled={!b.online}>
      <Plus size={18} aria-hidden /> New goal
    </button>
  )
  return (
    <section className="budget-goals" aria-label="Savings goals">
      {b.data.goals.length === 0 ? (
        <EmptyState art={<PiggyArt />} title="No savings goals yet" action={add}>
          Save towards something bigger, like the wedding, the renovation or a mortgage deposit. Log what you put in and see if you're on track.
        </EmptyState>
      ) : (
        <>
          <div className="budget-actions">{add}</div>
          {groups.active.length > 0 && <GoalList goals={groups.active} today={today} onOpen={setOpen} />}
          {groups.reached.length > 0 && (
            <>
              <h3 className="group-title">Reached</h3>
              <GoalList goals={groups.reached} today={today} onOpen={setOpen} />
            </>
          )}
          {groups.archived.length > 0 && (
            <details className="goal-archived">
              <summary>Archived ({groups.archived.length})</summary>
              <GoalList goals={groups.archived} today={today} onOpen={setOpen} />
            </details>
          )}
        </>
      )}
      <GoalDetail goal={openGoal} onClose={() => setOpen('')} onEdit={(g) => setEditing({ goal: g })} onEntry={(g, out) => setEntry({ goal: g, out })} />
      <GoalDialog open={!!editing} onClose={() => setEditing(null)} goal={editing?.goal} />
      <EntryDialog goal={entry?.goal ?? null} out={entry?.out ?? false} onClose={() => setEntry(null)} />
    </section>
  )
}

function GoalList({ goals, today, onOpen }: { goals: SavingsGoal[]; today: string; onOpen(id: string): void }) {
  const b = useBudgets()
  return (
    <ul className="goal-list">
      {goals.map((g) => {
        const p = goalProgress(g, b.data.entries, today)
        return (
          <li key={g.id}>
            <button className="goal-card" onClick={() => onOpen(g.id)} style={{ borderLeftColor: goalColor(g.color) }}>
              <span className="goal-card-head">
                <strong>{g.name}</strong>
                <span className="goal-card-figures">
                  {formatMoney(p.saved)} <small className="muted">/ {formatMoney(g.targetCents)}</small>
                </span>
              </span>
              <GoalBar goal={g} percent={p.percent} />
              <PaceLine goal={g} today={today} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
