import { HousePlug } from 'lucide-react'
import type { ModuleInfo } from '../components/PlaceholderModule'

// Planned modules (placeholders only — see docs/SPEC.md §2).
export const MODULES: Record<string, ModuleInfo> = {
  smarthome: { key: 'smarthome', name: 'Smart home', icon: HousePlug, color: 'var(--paper-2)', blurb: 'A floor plan of the new place with our smart devices on it.', plans: ['Floor plan of each room', 'Devices placed on the plan', 'Status at a glance'] },
}

export const SECTION_MODULES = {
  explore: [],
  plans: [],
  household: ['smarthome'],
} as const
