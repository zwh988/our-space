import { HousePlug, Images } from 'lucide-react'
import type { ModuleInfo } from '../components/PlaceholderModule'

// Planned modules (placeholders only — see docs/SPEC.md §2).
export const MODULES: Record<string, ModuleInfo> = {
  memories: { key: 'memories', name: 'Memories', icon: Images, color: 'var(--paper-2)', blurb: 'Photos, milestones and moments.', plans: ['Photo albums', 'Milestones', 'Shared experiences'] },
  smarthome: { key: 'smarthome', name: 'Smart home', icon: HousePlug, color: 'var(--paper-2)', blurb: 'A floor plan of the new place with our smart devices on it.', plans: ['Floor plan of each room', 'Devices placed on the plan', 'Status at a glance'] },
}

export const SECTION_MODULES = {
  explore: ['memories'],
  plans: [],
  household: ['smarthome'],
} as const
