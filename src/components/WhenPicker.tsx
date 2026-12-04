import { useState } from 'react'
import { daysAgoISO, todayISO } from '../lib/format'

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
  const choices: [WhenChoice, string][] = [
    ['today', 'Today'],
    ['yesterday', 'Yesterday'],
    ['date', 'Pick a date'],
    ['unknown', 'Don’t remember'],
  ]
  return (
    <>
      <div className="when-choices" role="radiogroup" aria-label="When">
        {choices.map(([k, text]) => (
          <button key={k} type="button" role="radio" aria-checked={w.when === k} className={`when-chip ${w.when === k ? 'on' : ''}`} onClick={() => w.setWhen(k)}>
            {text}
          </button>
        ))}
      </div>
      {w.when === 'date' && (
        <label className="field">
          <span>{label}</span>
          <input type="date" value={w.date} max={todayISO()} onChange={(e) => w.setDate(e.target.value)} />
        </label>
      )}
      {w.when === 'unknown' && <p className="muted small">It’ll be saved without a date. You can add one later.</p>}
    </>
  )
}
