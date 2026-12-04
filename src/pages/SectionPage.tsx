import { MODULES, SECTION_MODULES } from '../lib/modules'
import { PlaceholderCard } from '../components/PlaceholderModule'

const COPY = {
  explore: { title: 'Explore', lead: 'Discovering new things together. These modules are planned — nothing here works yet.' },
  plans: { title: 'Plans', lead: 'Keeping track of what’s coming up. Planned for a later release.' },
  household: { title: 'Household', lead: 'Running the home together. Planned for a later release.' },
}

export function SectionPage({ section }: { section: keyof typeof SECTION_MODULES }) {
  const copy = COPY[section]
  return (
    <div className="page">
      <header className="page-head">
        <h1>{copy.title}</h1>
        <p className="page-lead">{copy.lead}</p>
      </header>
      <div className="placeholder-grid">
        {SECTION_MODULES[section].map((k) => (
          <PlaceholderCard key={k} m={MODULES[k]} />
        ))}
      </div>
    </div>
  )
}
