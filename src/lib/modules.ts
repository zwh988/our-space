import { CalendarDays, CheckSquare, Images, PiggyBank, Wallet } from 'lucide-react'
import type { ModuleInfo } from '../components/PlaceholderModule'

// Planned modules (placeholders only — see docs/SPEC.md §2).
export const MODULES: Record<string, ModuleInfo> = {
  memories: { key: 'memories', name: 'Memories', icon: Images, color: 'var(--paper-2)', blurb: 'Photos, milestones and moments.', plans: ['Photo albums', 'Milestones', 'Shared experiences'] },
  calendar: { key: 'calendar', name: 'Calendar', icon: CalendarDays, color: 'var(--paper-2)', blurb: 'One calendar for the two of you.', plans: ['Shared events', 'Reminders'] },
  tasks: { key: 'tasks', name: 'Tasks', icon: CheckSquare, color: 'var(--paper-2)', blurb: 'Shared to-dos and household reminders.', plans: ['Shared to-do lists', 'Household reminders'] },
  expenses: { key: 'expenses', name: 'Expenses', icon: Wallet, color: 'var(--paper-2)', blurb: 'Who paid, who owes, all square.', plans: ['Record spending and payer', 'Splitting', 'Balances'] },
  budgets: { key: 'budgets', name: 'Budgets', icon: PiggyBank, color: 'var(--paper-2)', blurb: 'Monthly and renovation budgets.', plans: ['Monthly budgets', 'Renovation budget tracking'] },
}

export const SECTION_MODULES = {
  explore: ['memories'],
  plans: ['calendar', 'tasks'],
  household: ['expenses', 'budgets'],
} as const
