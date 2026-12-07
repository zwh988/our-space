import type { Budget, BudgetCategory, Expense, ExpenseCategory, GoalColor, GoalEntry, SavingsGoal } from './types'
import { EXPENSE_CATEGORIES } from './expenses'
import { formatMoney } from './money'
import { daysBetween } from './days'

/* ---- Monthly budgets ---- */

/** The budget that applies to `category` in `month` ("2026-12"): the latest row starting on or before it. */
export function budgetFor(budgets: Budget[], category: BudgetCategory, month: string): number | null {
  let best: Budget | null = null
  for (const b of budgets) {
    if (b.category !== category || b.month > month) continue
    if (!best || b.month > best.month) best = b
  }
  return best?.amountCents ?? null
}

export interface BudgetLine {
  key: ExpenseCategory
  budget: number
  spent: number
}

export interface MonthBudget {
  /** The overall budget: the 'total' row, else the sum of the category budgets (null when neither is set). */
  overall: number | null
  /** True when `overall` is the sum of the category budgets. */
  overallIsSum: boolean
  /** Everything spent in the month, in every category. */
  spent: number
  /** Categories with a budget, in the usual category order. */
  lines: BudgetLine[]
  /** Categories with spending but no budget, biggest first. */
  unbudgeted: { key: ExpenseCategory; spent: number }[]
}

/** Spending against budget for one month. Counts the whole household's spending (who paid and splits don't matter). */
export function monthBudget(budgets: Budget[], expenses: Expense[], month: string): MonthBudget {
  const spentBy = new Map<ExpenseCategory, number>()
  let spent = 0
  for (const e of expenses) {
    if (e.spentOn.slice(0, 7) !== month) continue
    spent += e.amountCents
    spentBy.set(e.category, (spentBy.get(e.category) ?? 0) + e.amountCents)
  }
  const lines: BudgetLine[] = []
  const unbudgeted: MonthBudget['unbudgeted'] = []
  for (const c of EXPENSE_CATEGORIES) {
    const budget = budgetFor(budgets, c.key, month)
    const s = spentBy.get(c.key) ?? 0
    if (budget !== null) lines.push({ key: c.key, budget, spent: s })
    else if (s > 0) unbudgeted.push({ key: c.key, spent: s })
  }
  unbudgeted.sort((a, b) => b.spent - a.spent)
  const total = budgetFor(budgets, 'total', month)
  const sum = lines.reduce((n, l) => n + l.budget, 0)
  return { overall: total ?? (lines.length ? sum : null), overallIsSum: total === null && lines.length > 0, spent, lines, unbudgeted }
}

/** "$120 left", "$30 over" or "Right on budget". */
export function leftLabel(budget: number, spent: number): string {
  const d = budget - spent
  return d > 0 ? `${formatMoney(d)} left` : d < 0 ? `${formatMoney(-d)} over` : 'Right on budget'
}

/** How far through the month `today` is (0–1), or null when `month` isn't the current month. */
export function monthElapsed(month: string, today: string): number | null {
  if (today.slice(0, 7) !== month) return null
  const [y, m] = month.split('-').map(Number)
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return Number(today.slice(8, 10)) / days
}

/** The categories' budgets that differ from what applies in `month`: what to save when the edit form is submitted. */
export function budgetChanges(budgets: Budget[], month: string, wanted: Partial<Record<BudgetCategory, number | null>>) {
  return (Object.entries(wanted) as [BudgetCategory, number | null][])
    .filter(([category, amount]) => budgetFor(budgets, category, month) !== amount)
    .map(([category, amountCents]) => ({ category, amountCents }))
}

/* ---- Savings goals ---- */

export const GOAL_COLORS: { key: GoalColor; label: string; color: string }[] = [
  { key: 'sun', label: 'Sun', color: 'var(--sun)' },
  { key: 'mint', label: 'Mint', color: 'var(--mint)' },
  { key: 'sky', label: 'Sky', color: 'var(--sky)' },
  { key: 'rose', label: 'Rose', color: 'var(--pink)' },
  { key: 'lilac', label: 'Lilac', color: 'var(--grape)' },
  { key: 'peach', label: 'Peach', color: 'var(--tangerine)' },
]
export const goalColor = (key: GoalColor) => (GOAL_COLORS.find((c) => c.key === key) ?? GOAL_COLORS[0]).color

/** Whole months from `today` to the target date's month ("by June 2028" in December 2026 = 18). */
export function monthsUntil(today: string, target: string): number {
  const [y, m] = today.split('-').map(Number)
  const [ty, tm] = target.split('-').map(Number)
  return (ty - y) * 12 + (tm - m)
}

export interface GoalProgress {
  saved: number
  left: number
  /** 0–100, rounded down. */
  percent: number
  reached: boolean
  /** With a target date and not reached: what's needed each month from now, in whole dollars (all of it once the date is this month or past). */
  perMonth: number | null
  /** The average put in per month since the goal was set up, in whole dollars; null before anything has been put in. */
  averagePerMonth: number | null
  /** Compares the average with what's needed; null when there's nothing to compare. */
  onTrack: boolean | null
}

export function goalProgress(goal: SavingsGoal, entries: GoalEntry[], today: string): GoalProgress {
  const mine = entries.filter((e) => e.goalId === goal.id)
  const added = mine.reduce((n, e) => n + e.amountCents, 0)
  const saved = goal.startCents + added
  const left = Math.max(0, goal.targetCents - saved)
  const reached = saved >= goal.targetCents
  const percent = Math.max(0, Math.min(100, Math.floor((saved / goal.targetCents) * 100)))
  const perMonth = goal.targetDate && !reached ? Math.ceil(left / Math.max(1, monthsUntil(today, goal.targetDate)) / 100) * 100 : null
  const since = goal.createdAt.slice(0, 10)
  const averagePerMonth = mine.length ? Math.round(added / Math.max(1, daysBetween(since, today) / 30.44) / 100) * 100 : null
  const onTrack = perMonth !== null && averagePerMonth !== null ? averagePerMonth >= perMonth : null
  return { saved, left, percent, reached, perMonth, averagePerMonth, onTrack }
}

/** Entries of one goal, newest first. */
export const goalEntries = (entries: GoalEntry[], goalId: string) =>
  entries.filter((e) => e.goalId === goalId).sort((a, b) => b.addedOn.localeCompare(a.addedOn) || b.createdAt.localeCompare(a.createdAt))

/** Goals grouped: still going (by target date, undated last), reached, and archived. */
export function groupGoals(goals: SavingsGoal[], entries: GoalEntry[], today: string) {
  const active: SavingsGoal[] = []
  const reached: SavingsGoal[] = []
  const archived: SavingsGoal[] = []
  for (const g of goals) {
    if (g.archived) archived.push(g)
    else if (goalProgress(g, entries, today).reached) reached.push(g)
    else active.push(g)
  }
  active.sort((a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999') || a.name.localeCompare(b.name))
  return { active, reached, archived }
}
