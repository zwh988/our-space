import { Link } from 'react-router-dom'
import { ArrowRight, Heart, UtensilsCrossed } from 'lucide-react'
import { MODULES, SECTION_MODULES } from '../lib/modules'
import { PlaceholderCard } from '../components/PlaceholderModule'
import { useFood } from '../state/Food'
import { useDates } from '../state/Dates'

const COPY = {
  explore: { title: 'Explore', lead: 'Discovering new things together.' },
  plans: { title: 'Plans', lead: 'Keeping track of what’s coming up. Planned for a later release.' },
  household: { title: 'Household', lead: 'Running the home together. Planned for a later release.' },
}

export function SectionPage({ section }: { section: keyof typeof SECTION_MODULES }) {
  const copy = COPY[section]
  const food = useFood()
  const visited = new Set(food.data.visits.map((v) => v.placeId)).size
  const dates = useDates()
  const datesDone = new Set(dates.data.completions.map((c) => c.ideaId)).size
  return (
    <div className="page">
      <header className="page-head">
        <h1>{copy.title}</h1>
        <p className="page-lead">{copy.lead}</p>
      </header>
      <div className="placeholder-grid">
        {section === 'explore' && (
          <>
          <Link to="/explore/food" className="placeholder-card live-card">
            <div className="placeholder-icon" style={{ background: 'var(--grape-soft)' }}>
              <UtensilsCrossed size={26} aria-hidden />
            </div>
            <div className="placeholder-text">
              <div className="placeholder-title">
                <h3>Food places</h3>
                <ArrowRight size={18} aria-hidden />
              </div>
              <p>Places to try and places you loved.</p>
              <p className="muted small">
                {food.data.places.length - visited} to try · {visited} visited
              </p>
            </div>
          </Link>
          <Link to="/explore/dates" className="placeholder-card live-card">
            <div className="placeholder-icon" style={{ background: 'var(--pink-soft)' }}>
              <Heart size={26} aria-hidden />
            </div>
            <div className="placeholder-text">
              <div className="placeholder-title">
                <h3>Date ideas</h3>
                <ArrowRight size={18} aria-hidden />
              </div>
              <p>A jar of things to do together.</p>
              <p className="muted small">
                {dates.data.ideas.length - datesDone} in the jar · {datesDone} done
              </p>
            </div>
          </Link>
          </>
        )}
        {SECTION_MODULES[section].map((k) => (
          <PlaceholderCard key={k} m={MODULES[k]} />
        ))}
      </div>
    </div>
  )
}
