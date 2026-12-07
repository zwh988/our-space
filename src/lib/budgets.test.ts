import { describe, expect, it } from 'vitest'
import { budgetChanges, budgetFor, goalProgress, groupGoals, leftLabel, monthBudget, monthElapsed, monthsUntil } from './budgets'
import type { Budget, Expense, GoalEntry, SavingsGoal } from './types'

const budget = (category: Budget['category'], month: string, amountCents: number | null): Budget => ({ id: Math.random().toString(36), category, month, amountCents })
const expense = (p: Partial<Expense>): Expense => ({
  id: Math.random().toString(36),
  description: 'Thing',
  amountCents: 1000,
  spentOn: '2026-12-05',
  paidBy: 'me',
  category: 'other',
  split: 'equal',
  otherShareCents: 500,
  notes: null,
  receipt: null,
  addedBy: 'me',
  createdAt: '2026-12-05T10:00:00Z',
  ...p,
})
const goal = (p: Partial<SavingsGoal>): SavingsGoal => ({
  id: 'g',
  name: 'Wedding',
  targetCents: 1200000,
  targetDate: null,
  startCents: 0,
  color: 'rose',
  note: null,
  archived: false,
  addedBy: 'me',
  createdAt: '2026-06-07T10:00:00Z',
  ...p,
})
const entry = (amountCents: number, goalId = 'g', addedOn = '2026-10-01'): GoalEntry => ({ id: Math.random().toString(36), goalId, amountCents, person: 'me', addedOn, note: null, addedBy: 'me', createdAt: `${addedOn}T10:00:00Z` })

describe('monthly budgets', () => {
  const rows = [budget('groceries', '2026-10', 60000), budget('groceries', '2027-01', 50000), budget('groceries', '2027-03', null), budget('total', '2026-12', 200000)]

  it('repeats a budget until a later one replaces or clears it', () => {
    expect(budgetFor(rows, 'groceries', '2026-09')).toBeNull()
    expect(budgetFor(rows, 'groceries', '2026-10')).toBe(60000)
    expect(budgetFor(rows, 'groceries', '2026-12')).toBe(60000)
    expect(budgetFor(rows, 'groceries', '2027-02')).toBe(50000)
    expect(budgetFor(rows, 'groceries', '2027-05')).toBeNull()
    expect(budgetFor(rows, 'fun', '2026-12')).toBeNull()
  })

  it('compares the whole household’s spending with each budget', () => {
    const expenses = [
      expense({ category: 'groceries', amountCents: 40000, paidBy: 'sam', split: 'none', otherShareCents: 0 }),
      expense({ category: 'groceries', amountCents: 25000 }),
      expense({ category: 'fun', amountCents: 3000 }),
      expense({ category: 'travel', amountCents: 9000 }),
      expense({ category: 'groceries', amountCents: 99999, spentOn: '2026-11-30' }),
    ]
    const mb = monthBudget(rows, expenses, '2026-12')
    expect(mb.lines).toEqual([{ key: 'groceries', budget: 60000, spent: 65000 }])
    expect(mb.unbudgeted).toEqual([
      { key: 'travel', spent: 9000 },
      { key: 'fun', spent: 3000 },
    ])
    expect(mb.spent).toBe(77000)
    expect(mb.overall).toBe(200000)
    expect(mb.overallIsSum).toBe(false)
  })

  it('adds up the category budgets when there is no overall budget', () => {
    const mb = monthBudget([budget('groceries', '2026-12', 60000), budget('fun', '2026-12', 20000)], [], '2026-12')
    expect(mb.overall).toBe(80000)
    expect(mb.overallIsSum).toBe(true)
    expect(monthBudget([], [], '2026-12').overall).toBeNull()
  })

  it('labels what is left', () => {
    expect(leftLabel(60000, 45000)).toBe('$150 left')
    expect(leftLabel(60000, 65050)).toBe('$50.50 over')
    expect(leftLabel(100, 100)).toBe('Right on budget')
  })

  it('knows how far through the month today is', () => {
    expect(monthElapsed('2026-12', '2026-12-31')).toBe(1)
    expect(monthElapsed('2027-02', '2027-02-14')).toBe(0.5)
    expect(monthElapsed('2026-11', '2026-12-07')).toBeNull()
  })

  it('saves only the budgets that changed', () => {
    expect(budgetChanges(rows, '2026-12', { groceries: 60000, total: 200000, fun: null, home: 30000 })).toEqual([{ category: 'home', amountCents: 30000 }])
    expect(budgetChanges(rows, '2026-12', { groceries: null })).toEqual([{ category: 'groceries', amountCents: null }])
  })
})

describe('savings goals', () => {
  it('counts what was already saved, put in and taken out', () => {
    const p = goalProgress(goal({ startCents: 200000 }), [entry(100000), entry(-50000), entry(999, 'other')], '2026-12-07')
    expect(p.saved).toBe(250000)
    expect(p.left).toBe(950000)
    expect(p.percent).toBe(20)
    expect(p.reached).toBe(false)
    expect(p.perMonth).toBeNull()
    expect(p.onTrack).toBeNull()
  })

  it('works out the monthly amount to reach the target by its date, and whether we are on track', () => {
    expect(monthsUntil('2026-12-07', '2028-06-01')).toBe(18)
    // 12,000 left over 18 months = 666.67, so $667 a month; 6 months of 1,200 put in = about 1,200 a month.
    const g = goal({ targetDate: '2028-06-01', startCents: 0, targetCents: 1920000 })
    const p = goalProgress(g, [1, 2, 3, 4, 5, 6].map(() => entry(120000)), '2026-12-07')
    expect(p.saved).toBe(720000)
    expect(p.perMonth).toBe(66700)
    expect(p.averagePerMonth).toBeGreaterThan(110000)
    expect(p.onTrack).toBe(true)
    const behind = goalProgress(g, [entry(60000)], '2026-12-07')
    expect(behind.onTrack).toBe(false)
  })

  it('asks for everything that is left once the target month arrives', () => {
    const p = goalProgress(goal({ targetDate: '2026-12-20' }), [entry(200000)], '2026-12-07')
    expect(p.perMonth).toBe(1000000)
  })

  it('groups goals into going, reached and archived', () => {
    const goals = [goal({ id: 'a', name: 'Later', targetDate: null }), goal({ id: 'b', name: 'Soon', targetDate: '2027-06-01' }), goal({ id: 'c', name: 'Sofa', targetCents: 1000 }), goal({ id: 'd', name: 'Dropped', archived: true })]
    const g = groupGoals(goals, [entry(1000, 'c')], '2026-12-07')
    expect(g.active.map((x) => x.name)).toEqual(['Soon', 'Later'])
    expect(g.reached.map((x) => x.name)).toEqual(['Sofa'])
    expect(g.archived.map((x) => x.name)).toEqual(['Dropped'])
  })
})
