import { Link } from 'react-router-dom'
import { categoryOf, dayHeading, eventsByDay, timeLabel } from '../lib/calendar'
import { addDaysISO } from '../lib/days'
import { todayISO } from '../lib/format'
import { useCalendar } from '../state/Calendar'

/** Home's "Coming up": events today and in the next 7 days. Hidden when there are none. */
export function ComingUpCard() {
  const cal = useCalendar()
  const today = todayISO()
  const byDay = eventsByDay(cal.data.events, today, addDaysISO(today, 7))
  const rows = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([day, list]) => list.filter((o) => o.start === day || day === today).map((o) => ({ day, o })))
  if (rows.length === 0) return null
  return (
    <section className="card coming-up">
      <div className="card-head">
        <h2>Coming up</h2>
        <Link to="/together/calendar?view=upcoming" className="link">
          Calendar
        </Link>
      </div>
      <ul className="mini-list">
        {rows.slice(0, 5).map(({ day, o }) => (
          <li key={o.event.id + day}>
            <Link className="mini-row" to={`/together/calendar?day=${day}&month=${day.slice(0, 7)}&e=${encodeURIComponent(o.event.id)}`}>
              <span className="cat-dot" style={{ background: categoryOf(o.event.category).color }} aria-hidden />
              <span>{o.event.title}</span>
              <span className="muted small">
                {dayHeading(day, today).replace(/ \d{4}$/, '')} · {timeLabel(o, day)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > 5 && <p className="muted small">and {rows.length - 5} more this week</p>}
    </section>
  )
}
