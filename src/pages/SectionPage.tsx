import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, CheckSquare, Heart, UtensilsCrossed } from 'lucide-react'
import { MODULES, SECTION_MODULES } from '../lib/modules'
import { PlaceholderCard } from '../components/PlaceholderModule'
import { useFood } from '../state/Food'
import { useDates } from '../state/Dates'
import { useTasks } from '../state/Tasks'
import { useCalendar } from '../state/Calendar'
import { todayISO } from '../lib/format'

// Only shown inside the household routes, which mount the renovation, expenses and budgets providers (App.tsx).
const RenovationCard = lazy(() => import('./Renovation').then((m) => ({ default: m.RenovationCard })))
const ExpensesCard = lazy(() => import('./Expenses').then((m) => ({ default: m.ExpensesCard })))
// Only shown inside the together routes, which mount the memories provider (App.tsx).
const MemoriesCard = lazy(() => import('./Memories').then((m) => ({ default: m.MemoriesCard })))
const BudgetsCard = lazy(() => import('./Budgets').then((m) => ({ default: m.BudgetsCard })))

const COPY = {
  together: { title: 'Together', lead: 'What’s coming up, things to try, and what we’ve done.' },
  household: { title: 'Household', lead: 'Running the home together.' },
}

export function SectionPage({ section }: { section: keyof typeof SECTION_MODULES }) {
  const copy = COPY[section]
  const food = useFood()
  const visited = new Set(food.data.visits.map((v) => v.placeId)).size
  const dates = useDates()
  const datesDone = new Set(dates.data.completions.map((c) => c.ideaId)).size
  const tasks = useTasks()
  const openTasks = tasks.data.tasks.filter((t) => !t.doneAt)
  const today = todayISO()
  const cal = useCalendar()
  // One-off events still to come (repeats are counted where they're expanded, in the calendar itself).
  const ahead = cal.data.events.filter((e) => !e.repeatUnit && (e.endsOn ?? e.startsOn) >= today).length
  const repeating = cal.data.events.filter((e) => e.repeatUnit).length
  const overdue = openTasks.filter((t) => t.dueOn && t.dueOn < today).length
  const calendarCard = (
    <Link to="/together/calendar" className="placeholder-card live-card">
      <div className="placeholder-icon" style={{ background: 'var(--sky-soft)' }}>
        <CalendarDays size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>Calendar</h3>
          <ArrowRight size={18} aria-hidden />
        </div>
        <p>What’s coming up, for one or both of you.</p>
        <p className="muted small">
          {ahead} coming up{repeating ? ` · ${repeating} repeating` : ''}
        </p>
      </div>
    </Link>
  )
  const tasksCard = (
    <Link to="/household/tasks" className="placeholder-card live-card">
      <div className="placeholder-icon" style={{ background: 'var(--mint-soft)' }}>
        <CheckSquare size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>Tasks</h3>
          <ArrowRight size={18} aria-hidden />
        </div>
        <p>Shared to-dos and household reminders.</p>
        <p className="muted small">
          {openTasks.length} open{overdue ? ` · ${overdue} overdue` : ''}
        </p>
      </div>
    </Link>
  )
  return (
    <div className="page">
      <header className="page-head">
        <h1>{copy.title}</h1>
        <p className="page-lead">{copy.lead}</p>
      </header>
      {section === 'together' ? (
        <>
          <section className="section-group" aria-labelledby="grp-coming">
            <h2 id="grp-coming" className="section-group-head">Coming up</h2>
            <div className="placeholder-grid">{calendarCard}</div>
          </section>
          <section className="section-group" aria-labelledby="grp-ideas">
            <h2 id="grp-ideas" className="section-group-head">Ideas</h2>
            <div className="placeholder-grid">
              <Link to="/together/food" className="placeholder-card live-card">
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
              <Link to="/together/dates" className="placeholder-card live-card">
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
            </div>
          </section>
          <section className="section-group" aria-labelledby="grp-memories">
            <h2 id="grp-memories" className="section-group-head">Memories</h2>
            <div className="placeholder-grid">
              <Suspense fallback={null}>
                <MemoriesCard />
              </Suspense>
            </div>
          </section>
        </>
      ) : (
        <div className="placeholder-grid">
          {tasksCard}
          <Suspense fallback={null}>
            <ExpensesCard />
            <BudgetsCard />
            <RenovationCard />
          </Suspense>
          {SECTION_MODULES[section].map((k) => (
            <PlaceholderCard key={k} m={MODULES[k]} />
          ))}
        </div>
      )}
    </div>
  )
}
