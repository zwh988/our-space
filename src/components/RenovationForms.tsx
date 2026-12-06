import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import type { RenovationItem, RenovationProduct, RenovationRoom } from '../lib/types'
import { formatMoney, moneyInput, parseMoney } from '../lib/renovation'
import { todayISO } from '../lib/format'
import { useRenovation, type PhotoChange } from '../state/Renovation'
import { ConfirmDialog, Dialog, useOnOpen } from './Dialog'
import { useStoredPhoto } from './Photos'
import { RENOVATION_BUCKET } from '../state/Renovation'

/** A money input: free text ("1,299.50"), checked as you type. */
function MoneyField({ label, value, onChange, placeholder }: { label: string; value: string; onChange(v: string): void; placeholder?: string }) {
  const bad = Number.isNaN(parseMoney(value))
  return (
    <label className="field">
      <span>{label}</span>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? 'e.g. 1,200'} aria-invalid={bad} />
      {bad && <small className="form-error">Enter an amount, like 1200 or 1,299.50.</small>}
    </label>
  )
}

const money = (v: string) => {
  const c = parseMoney(v)
  return c === null || Number.isNaN(c) ? null : c
}
const moneyOk = (v: string) => !Number.isNaN(parseMoney(v))

/* ---- Room ---- */

export function RoomDialog({ open, onClose, room }: { open: boolean; onClose(): void; room?: RenovationRoom }) {
  const reno = useRenovation()
  const [name, setName] = useState('')
  const [budget, setBudget] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  useOnOpen(open, () => {
    setName(room?.name ?? '')
    setBudget(moneyInput(room?.budgetCents ?? null))
  })
  const clash = reno.rooms.some((r) => r.id !== room?.id && r.name.toLowerCase() === name.trim().toLowerCase())
  const problem = !name.trim() ? 'Give it a name.' : clash ? 'There’s already a room with that name.' : !moneyOk(budget) ? 'Check the budget.' : null
  const save = async () => {
    setBusy(true)
    const input = { name: name.trim(), budgetCents: money(budget) }
    const done = room ? await reno.updateRoom(room.id, input) : !!(await reno.addRoom(input))
    setBusy(false)
    if (done) onClose()
  }
  const count = room ? reno.itemsIn(room.id).length : 0
  return (
    <Dialog open={open} onClose={onClose} title={room ? 'Edit room' : 'Add a room'}>
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>Room</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Kitchen" />
          </label>
          <MoneyField label="Budget (optional)" value={budget} onChange={setBudget} />
          {problem && name.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          {room && (
            <button className="btn ghost danger-text spacer-right" onClick={() => setConfirmDelete(true)} disabled={busy || !reno.online}>
              <Trash2 size={16} aria-hidden /> Delete
            </button>
          )}
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !reno.online}>
            {busy ? 'Saving…' : room ? 'Save' : 'Add room'}
          </button>
        </div>
      </div>
      {room && (
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          title="Delete this room?"
          body={`“${room.name}”${count ? ` and its ${count} ${count === 1 ? 'item' : 'items'}, with their options and notes,` : ''} will be removed for both of you. This can’t be undone.`}
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            if (await reno.deleteRoom(room)) onClose()
          }}
        />
      )}
    </Dialog>
  )
}

/* ---- Item ---- */

export function ItemDialog({ open, onClose, item, roomId, onAdded }: { open: boolean; onClose(): void; item?: RenovationItem; roomId?: string; onAdded?(id: string): void }) {
  const reno = useRenovation()
  const [name, setName] = useState('')
  const [room, setRoom] = useState('')
  const [budget, setBudget] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  useOnOpen(open, () => {
    setName(item?.name ?? '')
    setRoom(item?.roomId ?? roomId ?? reno.rooms[0]?.id ?? '')
    setBudget(moneyInput(item?.budgetCents ?? null))
    setNotes(item?.notes ?? '')
  })
  const problem = !name.trim() ? 'Give it a name.' : !room ? 'Pick a room (add one first).' : !moneyOk(budget) ? 'Check the budget.' : null
  const save = async () => {
    setBusy(true)
    const input = { roomId: room, name: name.trim(), budgetCents: money(budget), notes: notes.trim() || null }
    if (item) {
      const done = await reno.updateItem(item.id, input)
      setBusy(false)
      if (done) onClose()
    } else {
      const id = await reno.addItem(input)
      setBusy(false)
      if (id) {
        onClose()
        onAdded?.(id)
      }
    }
  }
  return (
    <Dialog open={open} onClose={onClose} title={item ? 'Edit item' : 'Add an item'}>
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>Item</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. Fridge" />
          </label>
          <label className="field">
            <span>Room</span>
            <select value={room} onChange={(e) => setRoom(e.target.value)}>
              {reno.rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <MoneyField label="Budget (optional)" value={budget} onChange={setBudget} />
          <label className="field">
            <span>Notes (optional)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={2000} placeholder="Measurements, where it goes…" />
          </label>
          {problem && name.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !reno.online}>
            {busy ? 'Saving…' : item ? 'Save' : 'Add item'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/* ---- Option ---- */

export function OptionDialog({ open, onClose, itemId, option }: { open: boolean; onClose(): void; itemId: string; option?: RenovationProduct }) {
  const reno = useRenovation()
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [link, setLink] = useState('')
  const [dimensions, setDimensions] = useState('')
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<PhotoChange>({ kind: 'keep' })
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const stored = useStoredPhoto(RENOVATION_BUCKET, option?.photo)
  useOnOpen(open, () => {
    setName(option?.name ?? '')
    setPrice(moneyInput(option?.priceCents ?? null))
    setLink(option?.link ?? '')
    setDimensions(option?.dimensions ?? '')
    setNotes(option?.notes ?? '')
    setPhoto({ kind: 'keep' })
    setPreview(null)
  })
  const shown = photo.kind === 'new' ? preview : photo.kind === 'remove' ? null : stored
  const linkBad = !!link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())
  const problem = !name.trim() ? 'Give it a name.' : !moneyOk(price) ? 'Check the price.' : linkBad ? 'The link must start with http:// or https://.' : null
  const pick = (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(f))
    setPhoto({ kind: 'new', file: f })
  }
  const save = async () => {
    setBusy(true)
    const input = { name: name.trim(), priceCents: money(price), link: link.trim() || null, dimensions: dimensions.trim() || null, notes: notes.trim() || null, photo: option?.photo ?? null }
    const done = option ? await reno.updateOption(option, input, photo) : await reno.addOption(itemId, input, photo)
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title={option ? 'Edit option' : 'Add an option'} className="dialog-place">
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>Option</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder="Brand and model" />
          </label>
          <MoneyField label="Price (optional)" value={price} onChange={setPrice} />
          <label className="field">
            <span>Web link (optional)</span>
            <input type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} maxLength={1000} placeholder="https://" />
          </label>
          <label className="field">
            <span>Dimensions (optional)</span>
            <input value={dimensions} onChange={(e) => setDimensions(e.target.value)} maxLength={100} placeholder="e.g. 60 x 66 x 186 cm" />
          </label>
          <label className="field">
            <span>Notes (optional)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={2000} placeholder="Warranty, delivery, what you liked…" />
          </label>
          <div className="field">
            <span>Photo (optional)</span>
            <div className="option-photo-edit">
              {shown ? <img src={shown} alt="" className="option-photo" /> : <div className="option-photo option-photo-empty" aria-hidden />}
              <div className="option-photo-buttons">
                <button type="button" className="btn small" onClick={() => fileInput.current?.click()}>
                  <ImagePlus size={16} aria-hidden /> {shown ? 'Replace' : 'Add a photo'}
                </button>
                {shown && (
                  <button type="button" className="btn small ghost" onClick={() => setPhoto(option?.photo ? { kind: 'remove' } : { kind: 'keep' })}>
                    Remove
                  </button>
                )}
              </div>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files)} />
            </div>
          </div>
          {problem && name.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !reno.online}>
            {busy ? 'Saving…' : option ? 'Save' : 'Add option'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/* ---- Bought ---- */

export function BoughtDialog({ open, onClose, item }: { open: boolean; onClose(): void; item: RenovationItem }) {
  const reno = useRenovation()
  const [paid, setPaid] = useState('')
  const [on, setOn] = useState('')
  const [busy, setBusy] = useState(false)
  const chosen = item.chosenProductId ? reno.product(item.chosenProductId) : undefined
  useOnOpen(open, () => {
    setPaid(moneyInput(item.paidCents ?? chosen?.priceCents ?? null))
    setOn(item.boughtOn ?? todayISO())
  })
  const cents = parseMoney(paid)
  const problem = cents === null ? 'Enter what you paid (0 if it was free).' : Number.isNaN(cents) ? 'Check the amount.' : null
  const save = async () => {
    setBusy(true)
    const done = await reno.setBought(item, cents, on || null)
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title={item.paidCents === null ? `Bought “${item.name}”` : 'Edit purchase'}>
      <div className="place-form">
        <div className="place-fields">
          <MoneyField label="Amount paid" value={paid} onChange={setPaid} placeholder="0" />
          {chosen?.priceCents != null && cents !== chosen.priceCents && (
            <small className="muted">
              Listed at {formatMoney(chosen.priceCents)} ({chosen.name}).
            </small>
          )}
          <label className="field">
            <span>Date (optional)</span>
            <input type="date" value={on} max={todayISO()} onChange={(e) => setOn(e.target.value)} />
          </label>
          {problem && paid.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !reno.online}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
