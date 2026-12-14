import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { backend } from '../data/backend'
import { errorMessage, formatDate, todayISO } from '../lib/format'
import { LINK_LABELS, MAX_MEMORY_PHOTOS } from '../lib/memories'
import { compressPhoto } from '../lib/photos'
import type { Memory, MemoryLink, MemoryLinkKind } from '../lib/types'
import { useCalendar } from '../state/Calendar'
import { useCollection } from '../state/Collection'
import { useDates } from '../state/Dates'
import { useFood } from '../state/Food'
import { useMemories } from '../state/Memories'
import { useToast } from '../state/Toasts'
import { Dialog, useOnOpen } from './Dialog'
import { StoredPhoto } from './Photos'

interface NewPhoto {
  blob: Blob
  preview: string
}

/** Add or edit a memory: title, date (or "don't remember"), milestone, note, one link, up to 10 photos. */
export function MemoryDialog({ open, memory, onClose, onSaved }: { open: boolean; memory?: Memory; onClose(): void; onSaved?(id: string): void }) {
  const mem = useMemories()
  const toast = useToast()
  const [title, setTitle] = useState('')
  const [day, setDay] = useState<string | null>(todayISO())
  const [note, setNote] = useState('')
  const [milestone, setMilestone] = useState(false)
  const [link, setLink] = useState<MemoryLink | null>(null)
  const [keep, setKeep] = useState<string[]>([])
  const [fresh, setFresh] = useState<NewPhoto[]>([])
  const [preparing, setPreparing] = useState(false)
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useOnOpen(open, () => {
    setTitle(memory?.title ?? '')
    setDay(memory ? memory.happenedOn : todayISO())
    setNote(memory?.note ?? '')
    setMilestone(memory?.milestone ?? false)
    setLink(memory?.link ?? null)
    setKeep(memory?.photos ?? [])
    setFresh([])
  })

  // Free preview memory when the form goes away.
  const freshRef = useRef(fresh)
  useEffect(() => {
    freshRef.current = fresh
  }, [fresh])
  useEffect(() => () => freshRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  const room = MAX_MEMORY_PHOTOS - keep.length - fresh.length

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const chosen = [...files].slice(0, room)
    if (files.length > room) toast.error(`Up to ${MAX_MEMORY_PHOTOS} photos per memory.`)
    setPreparing(true)
    // The demo keeps photos in browser storage, so it shrinks them further.
    const [side, q] = backend.mode === 'demo' ? [640, 0.7] : [1600, 0.82]
    const ready: NewPhoto[] = []
    for (const f of chosen) {
      try {
        const blob = await compressPhoto(f, side, q)
        ready.push({ blob, preview: URL.createObjectURL(blob) })
      } catch (e) {
        toast.error(errorMessage(e))
      }
    }
    setFresh((prev) => [...prev, ...ready].slice(0, MAX_MEMORY_PHOTOS))
    setPreparing(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  const close = () => {
    fresh.forEach((p) => URL.revokeObjectURL(p.preview))
    setFresh([])
    onClose()
  }

  const save = async () => {
    setBusy(true)
    const id = await mem.save(
      memory ?? null,
      { title: title.trim(), happenedOn: day, note: note.trim() || null, milestone: milestone && !!day, link },
      keep,
      fresh.map((p) => p.blob),
    )
    setBusy(false)
    if (id) {
      close()
      onSaved?.(id)
    }
  }

  const problem = !title.trim() ? 'Give it a title.' : milestone && !day ? 'A milestone needs a date.' : null

  return (
    <Dialog open={open} onClose={close} title={memory ? 'Edit memory' : 'Add a memory'} className="dialog-place">
      <div className="place-form">
      <div className="place-fields">
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Our first trip together" autoFocus={!memory} />
        </label>

        <div className="field">
          <span>When</span>
          <div className="row-wrap">
            <input type="date" value={day ?? ''} max={todayISO()} disabled={day === null} onChange={(e) => setDay(e.target.value || todayISO())} aria-label="Date" />
            <label className="check-row">
              <input type="checkbox" checked={day === null} onChange={(e) => setDay(e.target.checked ? null : memory?.happenedOn ?? todayISO())} />
              <span>Don’t remember</span>
            </label>
          </div>
        </div>

        <label className="check-row">
          <input type="checkbox" checked={milestone} disabled={day === null} onChange={(e) => setMilestone(e.target.checked)} />
          <span>Milestone (first date, moving in…): remembered every year{day ? ` on ${formatDate(day, { day: 'numeric', month: 'long' })}` : ''}</span>
        </label>

        <label className="field">
          <span>Note (optional)</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={4000} placeholder="What happened, what we said, what we ate…" />
        </label>

        <LinkPicker value={link} onChange={setLink} />

        <div className="field">
          <span>Photos (optional, up to {MAX_MEMORY_PHOTOS})</span>
          <div className="review-photos editing">
            {keep.map((p, i) => (
              <span key={p} className="photo-edit">
                <StoredPhoto bucket="memory-photos" path={p} alt={`Photo ${i + 1}`} />
                <button type="button" className="photo-remove" aria-label={`Remove photo ${i + 1}`} onClick={() => setKeep((k) => k.filter((x) => x !== p))}>
                  <X size={16} />
                </button>
              </span>
            ))}
            {fresh.map((p, i) => (
              <span key={p.preview} className="photo-edit">
                <span className="photo-tile">
                  <img src={p.preview} alt={`New photo ${i + 1}`} />
                </span>
                <button
                  type="button"
                  className="photo-remove"
                  aria-label={`Remove new photo ${i + 1}`}
                  onClick={() => {
                    URL.revokeObjectURL(p.preview)
                    setFresh((f) => f.filter((x) => x !== p))
                  }}
                >
                  <X size={16} />
                </button>
              </span>
            ))}
            {room > 0 && (
              <button type="button" className="photo-add" aria-label="Add photos" onClick={() => fileInput.current?.click()} disabled={preparing || busy}>
                <ImagePlus size={22} aria-hidden />
                <span>{preparing ? '…' : 'Add'}</span>
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
        </div>
        {problem && title.trim() && <small className="form-error">{problem}</small>}
      </div>
      <div className="row-end">
        <button className="btn ghost" onClick={close} disabled={busy}>
          Cancel
        </button>
        <button className="btn primary" onClick={() => void save()} disabled={busy || preparing || !!problem || !mem.online}>
          {busy ? (fresh.length ? 'Uploading…' : 'Saving…') : memory ? 'Save' : 'Add memory'}
        </button>
      </div>
      </div>
    </Dialog>
  )
}

/** "Goes with": a movie or series, food place, date idea or calendar event already in the app. */
function LinkPicker({ value, onChange }: { value: MemoryLink | null; onChange(v: MemoryLink | null): void }) {
  const options = useLinkOptions()
  const kind = value?.kind ?? ''
  const list = kind ? options[kind] : []
  return (
    <div className="field">
      <span>Goes with (optional)</span>
      <div className="row-wrap link-picker">
        <select
          value={kind}
          onChange={(e) => {
            const k = e.target.value as MemoryLinkKind | ''
            onChange(k && options[k][0] ? { kind: k, id: options[k][0].id } : null)
          }}
          aria-label="Kind of thing"
        >
          <option value="">Nothing</option>
          {(Object.keys(LINK_LABELS) as MemoryLinkKind[]).map((k) => (
            <option key={k} value={k} disabled={options[k].length === 0}>
              {LINK_LABELS[k]}
            </option>
          ))}
        </select>
        {kind && (
          <select value={value?.id ?? ''} onChange={(e) => onChange({ kind, id: e.target.value })} aria-label={LINK_LABELS[kind]}>
            {/* A link to something since deleted still shows until it's changed. */}
            {value && !list.some((o) => o.id === value.id) && <option value={value.id}>(removed)</option>}
            {list.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}

/** What a memory can link to, by kind, labelled for a dropdown. */
export function useLinkOptions(): Record<MemoryLinkKind, { id: string; label: string }[]> {
  const c = useCollection()
  const food = useFood()
  const dates = useDates()
  const cal = useCalendar()
  const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label)
  return {
    movie: c.data.movies.map((m) => ({ id: m.id, label: m.releaseYear ? `${m.title} (${m.releaseYear})` : m.title })).sort(byLabel),
    food: food.data.places.map((p) => ({ id: p.id, label: p.name })).sort(byLabel),
    date: dates.data.ideas.map((i) => ({ id: i.id, label: i.title })).sort(byLabel),
    event: [...cal.data.events]
      .sort((a, b) => (a.startsOn < b.startsOn ? 1 : -1))
      .map((e) => ({ id: e.id, label: `${e.title} · ${formatDate(e.startsOn)}` })),
  }
}
