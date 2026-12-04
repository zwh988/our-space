import { useState } from 'react'
import { daysAgoISO, todayISO } from '../lib/format'
import { addDaysISO } from '../lib/tasks'

/** A row of chip "radio buttons", then a date field when "Pick a date" is chosen. Shared by the past and future pickers. */
function DateChips<K extends string>({
  label,
  choices,
  value,
  onChange,
  date,
  onDate,
  dateLabel,
  min,
  max,
}: {
  label: string
  choices: [K, string][]
  value: K
  onChange(k: K): void
  date: string
  onDate(d: string): void
  dateLabel: string
  min?: string
  max?: string
}) {
  return (
    <>
      <div className="when-choices" role="radiogroup" aria-label={label}>
        {choices.map(([k, text]) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} className={`when-chip ${value === k ? 'on' : ''}`} onClick={() => onChange(k)}>
            {text}
          </button>
        ))}
      </div>
      {value === 'date' && (
        <label className="field">
          <span>{dateLabel}</span>
          <input type="date" value={date} min={min} max={max} onChange={(e) => onDate(e.target.value)} />
        </label>
      )}
    </>
  )
}

export type WhenChoice = 'today' | 'yesterday' | 'date' | 'unknown'

/** Today / Yesterday / Pick a date / Don't remember. Returns the chosen date (or null). */
export function useWhen() {
  const [when, setWhen] = useState<WhenChoice>('today')
  const [date, setDate] = useState(todayISO())
  const value: string | null = when === 'today' ? todayISO() : when === 'yesterday' ? daysAgoISO(1) : when === 'date' ? date || null : null
  const reset = () => {
    setWhen('today')
    setDate(todayISO())
  }
  return { when, setWhen, date, setDate, value, valid: when !== 'date' || !!date, reset }
}

export function WhenPicker({ w, label = 'Date' }: { w: ReturnType<typeof useWhen>; label?: string }) {
  return (
    <>
      <DateChips<WhenChoice>
        label="When"
        choices={[
          ['today', 'Today'],
          ['yesterday', 'Yesterday'],
          ['date', 'Pick a date'],
          ['unknown', 'Don’t remember'],
        ]}
        value={w.when}
        onChange={w.setWhen}
        date={w.date}
        onDate={w.setDate}
        dateLabel={label}
        max={todayISO()}
      />
      {w.when === 'unknown' && <p className="muted small">It’ll be saved without a date. You can add one later.</p>}
    </>
  )
}

export type DueChoice = 'today' | 'tomorrow' | 'date' | 'none'

function dueChoiceFor(due: string | null): DueChoice {
  if (!due) return 'none'
  const today = todayISO()
  if (due === today) return 'today'
  if (due === addDaysISO(today, 1)) return 'tomorrow'
  return 'date'
}

/** Today / Tomorrow / Pick a date / No due date, for things still to do. Returns the date (or null). */
export function useDue() {
  const [when, setWhen] = useState<DueChoice>('none')
  const [date, setDate] = useState(todayISO())
  const value: string | null = when === 'today' ? todayISO() : when === 'tomorrow' ? addDaysISO(todayISO(), 1) : when === 'date' ? date || null : null
  const reset = (due: string | null) => {
    setWhen(dueChoiceFor(due))
    setDate(due ?? todayISO())
  }
  return { when, setWhen, date, setDate, value, valid: when !== 'date' || !!date, reset }
}

export function DuePicker({ d }: { d: ReturnType<typeof useDue> }) {
  return (
    <DateChips<DueChoice>
      label="Due"
      choices={[
        ['today', 'Today'],
        ['tomorrow', 'Tomorrow'],
        ['date', 'Pick a date'],
        ['none', 'No due date'],
      ]}
      value={d.when}
      onChange={d.setWhen}
      date={d.date}
      onDate={d.setDate}
      dateLabel="Due on"
    />
  )
}
