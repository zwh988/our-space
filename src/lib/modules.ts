import { Images, PiggyBank } from 'lucide-react'
import type { ModuleInfo } from '../components/PlaceholderModule'

// Planned modules (placeholders only — see docs/SPEC.md §2).
export const MODULES: Record<string, ModuleInfo> = {
  memories: { key: 'memories', name: 'Memories', icon: Images, color: 'var(--paper-2)', blurb: 'Photos, milestones and moments.', plans: ['Photo albums', 'Milestones', 'Shared experiences'] },
  budgets: { key: 'budgets', name: 'Budgets', icon: PiggyBank, color: 'var(--paper-2)', blurb: 'Monthly budgets.', plans: ['Monthly budgets', 'Spending by category'] },
}

export const SECTION_MODULES = {
  explore: ['memories'],
  plans: [],
  household: ['budgets'],
} as const
