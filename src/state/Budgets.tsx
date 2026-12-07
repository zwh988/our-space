import { createContext, useContext, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { BudgetCategory, BudgetData, GoalEntry, GoalEntryInput, SavingsGoal, SavingsGoalInput } from '../lib/types'
import { useSession } from './Session'
import { useHouseholdData } from './householdData'

interface BudgetsState {
  data: BudgetData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  goal(id: string): SavingsGoal | undefined
  setBudgets(month: string, changes: { category: BudgetCategory; amountCents: number | null }[]): Promise<boolean>
  addGoal(input: SavingsGoalInput): Promise<boolean>
  updateGoal(goal: SavingsGoal, input: SavingsGoalInput, message?: string): Promise<boolean>
  deleteGoal(goal: SavingsGoal): Promise<boolean>
  addEntry(input: GoalEntryInput): Promise<boolean>
  deleteEntry(entry: GoalEntry): Promise<boolean>
}

const EMPTY: BudgetData = { budgets: [], goals: [], entries: [] }
const Ctx = createContext<BudgetsState | null>(null)

export function BudgetsProvider({ children }: { children: ReactNode }) {
  const { membership } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<BudgetData>({
    hid,
    cachePrefix: 'our-space-budgets-',
    empty: EMPTY,
    load: backend.loadBudgets,
    subscribe: backend.subscribeBudgets,
  })
  const ok = (r: { ok: boolean }) => r.ok

  const value: BudgetsState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    goal: (id) => data.goals.find((g) => g.id === id),
    setBudgets: async (month, changes) => ok(await write(() => backend.setBudgets(hid!, month, changes), 'Budgets saved')),
    addGoal: async (input) => ok(await write(() => backend.addGoal(hid!, input).then(() => undefined), `Added “${input.name}”`)),
    updateGoal: async (goal, input, message = 'Goal updated') => ok(await write(() => backend.updateGoal(goal.id, input), message)),
    deleteGoal: async (goal) => ok(await write(() => backend.deleteGoal(goal.id), `Removed “${goal.name}”`)),
    addEntry: async (input) => ok(await write(() => backend.addGoalEntry(hid!, input), input.amountCents > 0 ? 'Added to the goal' : 'Taken out of the goal')),
    deleteEntry: async (entry) => ok(await write(() => backend.deleteGoalEntry(entry.id), 'Entry removed')),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useBudgets(): BudgetsState {
  const c = useContext(Ctx)
  if (!c) throw new Error('BudgetsProvider missing')
  return c
}
