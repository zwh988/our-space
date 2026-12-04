import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import type { DateDuration, DateIdea, DateIdeaInput } from '../lib/types'
import { CATEGORY_SUGGESTIONS, COSTS, DURATION_ORDER, DURATIONS, normaliseLink } from '../lib/dates'
import { useDates } from '../state/Dates'
import { useFood } from '../state/Food'
import { Dialog } from './Dialog'
import { useWhen, WhenPicker } from './WhenPicker'

const BLANK: DateIdeaInput = { title: '', notes: null, category: null, costLevel: null, duration: null, link: null, foodPlaceId: null }

/** Title, category, cost, time, link, food place and notes. */
function IdeaFields({ value, onChange, linkError }: { value: DateIdeaInput; onChange: Dispatch<SetStateAction<DateIdeaInput>>; linkError: boolean }) {
  const dates = useDates()
  const food = useFood()
  const set = (patch: Partial<DateIdeaInput>) => onChange((prev) => ({ ...prev, ...patch }))
  const categories = useMemo(
    () => [...new Set([...CATEGORY_SUGGESTIONS, ...(dates.data.ideas.map((i) => i.category).filter(Boolean) as string[])])],
    [dates.data.ideas],
  )
  const places = useMemo(() => [...food.data.places].sort((a, b) => a.name.localeCompare(b.name)), [food.data.places])
  return (
    <div className="place-fields">
      <label className="field">
        <span>Idea</span>
        <input value={value.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} required placeholder="e.g. Sunset picnic at the lake" />
      </label>
      <div className="field">
        <span>Category</span>
        <div className="chip-row" role="group" aria-label="Category suggestions">
          {categories.map((c) => (
            <button key={c} type="button" className={`when-chip ${value.category === c ? 'on' : ''}`} aria-pressed={value.category === c} onClick={() => set({ category: value.category === c ? null : c })}>
              {c}
            </button>
          ))}
        </div>
        <input value={value.category ?? ''} onChange={(e) => set({ category: e.target.value || null })} maxLength={40} placeholder="Or type your own" aria-label="Category" />
      </div>
      <div className="field">
        <span>Cost</span>
        <div className="segmented price-pick" role="radiogroup" aria-label="Cost">
          {[null, 0, 1, 2, 3].map((n) => (
            <button
              key={n ?? 'none'}
              type="button"
              role="radio"
              aria-checked={value.costLevel === n}
              className={value.costLevel === n ? 'on' : ''}
              onClick={() => set({ costLevel: n })}
              aria-label={n == null ? 'Cost not set' : n === 0 ? 'Free' : `Cost level ${n} of 3`}
            >
              {n == null ? '–' : COSTS[n]}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span>How long</span>
        <div className="chip-row" role="radiogroup" aria-label="How long">
          {DURATION_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={value.duration === d}
              className={`when-chip ${value.duration === d ? 'on' : ''}`}
              onClick={() => set({ duration: value.duration === d ? null : (d as DateDuration) })}
            >
              {DURATIONS[d]}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>Food place (optional)</span>
        <select value={value.foodPlaceId ?? ''} onChange={(e) => set({ foodPlaceId: e.target.value || null })}>
          <option value="">None</option>
          {places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.area ? ` · ${p.area}` : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Link (optional)</span>
        <input type="url" inputMode="url" value={value.link ?? ''} onChange={(e) => set({ link: e.target.value || null })} maxLength={500} placeholder="Tickets, a recipe, an article…" />
        {linkError && <small className="form-error">That doesn’t look like a web link.</small>}
      </label>
      <label className="field">
        <span>Notes (optional)</span>
        <textarea value={value.notes ?? ''} onChange={(e) => set({ notes: e.target.value || null })} rows={2} maxLength={2000} placeholder="What to bring, when it’s on, who suggested it…" />
      </label>
    </div>
  )
}

function useIdeaForm(initial: DateIdeaInput) {
  const [form, setForm] = useState<DateIdeaInput>(initial)
  const link = normaliseLink(form.link)
  const linkError = !!form.link?.trim() && !link
  const clean = (): DateIdeaInput => ({
    costLevel: form.costLevel,
    duration: form.duration,
    foodPlaceId: form.foodPlaceId,
    title: form.title.trim(),
    category: form.category?.trim() || null,
    notes: form.notes?.trim() || null,
    link,
  })
  return { form, setForm, linkError, valid: !!form.title.trim() && !linkError, clean }
}

export function AddIdeaDialog({ open, onClose, onAdded }: { open: boolean; onClose(): void; onAdded(ideaId: string): void }) {
  const dates = useDates()
  const f = useIdeaForm(BLANK)
  const [doneAlready, setDoneAlready] = useState(false)
  const [busy, setBusy] = useState(false)
  const when = useWhen()

  useEffect(() => {
    if (!open) return
    f.setForm(BLANK)
    setDoneAlready(false)
    when.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const save = async () => {
    setBusy(true)
    const id = await dates.addIdea(f.clean())
    if (id && doneAlready) await dates.logDate(id, when.value)
    setBusy(false)
    if (id) {
      onClose()
      onAdded(id)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Add a date idea" className="dialog-place">
      <div className="place-form">
        <IdeaFields value={f.form} onChange={f.setForm} linkError={f.linkError} />
        <label className="check-row">
          <input type="checkbox" checked={doneAlready} onChange={(e) => setDoneAlready(e.target.checked)} />
          <span>We’ve already done this</span>
        </label>
        {doneAlready && <WhenPicker w={when} label="Done on" />}
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !f.valid || !when.valid || !dates.online}>
            {busy ? 'Saving…' : doneAlready ? 'Save to Done' : 'Put it in the jar'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

export function EditIdeaDialog({ open, onClose, idea }: { open: boolean; onClose(): void; idea: DateIdea }) {
  const dates = useDates()
  const f = useIdeaForm(idea)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) f.setForm(idea)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return (
    <Dialog open={open} onClose={onClose} title="Edit idea" className="dialog-place">
      <div className="place-form">
        <IdeaFields value={f.form} onChange={f.setForm} linkError={f.linkError} />
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy || !f.valid || !dates.online}
            onClick={async () => {
              setBusy(true)
              const ok = await dates.updateIdea(idea.id, f.clean())
              setBusy(false)
              if (ok) onClose()
            }}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
