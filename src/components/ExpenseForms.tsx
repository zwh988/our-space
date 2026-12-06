import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import type { Expense, ExpenseCategory, ExpenseSplit, Settlement } from '../lib/types'
import { EXPENSE_CATEGORIES, otherShare } from '../lib/expenses'
import { formatMoney, moneyInput, parseMoney } from '../lib/money'
import { formatDate, todayISO } from '../lib/format'
import { RECEIPT_BUCKET, useExpenses, type ReceiptChange } from '../state/Expenses'
import { useSession } from '../state/Session'
import { ConfirmDialog, Dialog, useOnOpen } from './Dialog'
import { useStoredPhoto } from './Photos'

const cents = (v: string) => {
  const c = parseMoney(v)
  return c === null || Number.isNaN(c) ? null : c
}

/** Add or edit an expense. Without a partner in the household yet, nothing is shared. */
export function ExpenseDialog({ open, onClose, expense }: { open: boolean; onClose(): void; expense?: Expense }) {
  const exp = useExpenses()
  const { me, partner, user } = useSession()
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [spentOn, setSpentOn] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('other')
  const [split, setSplit] = useState<ExpenseSplit>('equal')
  const [custom, setCustom] = useState('')
  const [customUnit, setCustomUnit] = useState<'amount' | 'percent'>('amount')
  const [notes, setNotes] = useState('')
  const [receipt, setReceipt] = useState<ReceiptChange>({ kind: 'keep' })
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const stored = useStoredPhoto(RECEIPT_BUCKET, expense?.receipt)

  useOnOpen(open, () => {
    setDescription(expense?.description ?? '')
    setAmount(moneyInput(expense?.amountCents ?? null))
    setSpentOn(expense?.spentOn ?? todayISO())
    setPaidBy(expense?.paidBy ?? user?.id ?? '')
    setCategory(expense?.category ?? 'other')
    setSplit(expense?.split ?? (partner ? 'equal' : 'none'))
    setCustom(expense?.split === 'custom' ? moneyInput(expense.otherShareCents) : '')
    setCustomUnit('amount')
    setNotes(expense?.notes ?? '')
    setReceipt({ kind: 'keep' })
    setPreview(null)
  })

  const total = cents(amount)
  const other = paidBy === me?.userId ? partner : me // the person who didn't pay
  const otherName = other?.userId === user?.id ? 'you' : (other?.displayName ?? 'them')
  const customCents = customUnit === 'percent' ? (total !== null && custom.trim() && !Number.isNaN(Number(custom)) ? Math.round((total * Number(custom)) / 100) : null) : cents(custom)
  const share = total === null ? 0 : otherShare(split, total, customCents ?? 0)
  const customBad = split === 'custom' && (customCents === null || (total !== null && (customCents < 0 || customCents > total)) || (customUnit === 'percent' && (Number(custom) < 0 || Number(custom) > 100)))
  const problem = !description.trim()
    ? 'Say what it was.'
    : total === null || total <= 0
      ? 'Enter the amount, like 42.50.'
      : !spentOn
        ? 'Pick a date.'
        : customBad
          ? `Enter ${otherName === 'you' ? 'your' : `${otherName}’s`} share, between 0 and the total.`
          : null

  const pick = (files: FileList | null) => {
    const f = files?.[0]
    if (!f) return
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(f))
    setReceipt({ kind: 'new', file: f })
  }
  const shown = receipt.kind === 'new' ? preview : receipt.kind === 'remove' ? null : stored

  const save = async () => {
    if (total === null) return
    setBusy(true)
    const input = {
      description: description.trim(),
      amountCents: total,
      spentOn,
      paidBy,
      category,
      split,
      otherShareCents: share,
      notes: notes.trim() || null,
      receipt: expense?.receipt ?? null,
    }
    const done = expense ? await exp.updateExpense(expense, input, receipt) : await exp.addExpense(input, receipt)
    setBusy(false)
    if (done) onClose()
  }

  const splits: [ExpenseSplit, string][] = [
    ['equal', 'Split equally'],
    ['custom', 'Custom'],
    ['other', `For ${otherName}`],
    ['none', 'Not shared'],
  ]

  return (
    <Dialog open={open} onClose={onClose} title={expense ? 'Edit expense' : 'Add an expense'} className="dialog-place">
      <div className="place-form">
        <div className="place-fields">
          <label className="field">
            <span>What was it?</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="e.g. Weekly shop" />
          </label>
          <div className="event-when">
            <label className="field">
              <span>Amount</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" aria-invalid={Number.isNaN(parseMoney(amount))} />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={spentOn} onChange={(e) => setSpentOn(e.target.value)} />
            </label>
          </div>

          {partner && me && (
            <>
              <div className="field">
                <span>Paid by</span>
                <div className="chip-row" role="radiogroup" aria-label="Paid by">
                  {[me, partner].map((m) => (
                    <button key={m.userId} type="button" role="radio" aria-checked={paidBy === m.userId} className={`when-chip ${paidBy === m.userId ? 'on' : ''}`} onClick={() => setPaidBy(m.userId)}>
                      {m.userId === user?.id ? 'Me' : m.displayName}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span>Split</span>
                <div className="chip-row" role="radiogroup" aria-label="Split">
                  {splits.map(([key, label]) => (
                    <button key={key} type="button" role="radio" aria-checked={split === key} className={`when-chip ${split === key ? 'on' : ''}`} onClick={() => setSplit(key)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {split === 'custom' && (
                <div className="repeat-row">
                  <label className="field">
                    <span>{otherName === 'you' ? 'Your share' : `${otherName}’s share`}</span>
                    <input inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={customUnit === 'percent' ? '50' : '0.00'} />
                  </label>
                  <select aria-label="Share as" value={customUnit} onChange={(e) => setCustomUnit(e.target.value as 'amount' | 'percent')}>
                    <option value="amount">$</option>
                    <option value="percent">%</option>
                  </select>
                </div>
              )}
              {total !== null && total > 0 && !customBad && (
                <p className="muted small expense-share-note">
                  {share === 0 ? 'Nobody owes anything for this.' : `${otherName === 'you' ? 'You owe' : `${otherName} owes`} ${formatMoney(share)}.`}
                </p>
              )}
            </>
          )}

          <div className="field">
            <span>Category</span>
            <div className="chip-row" role="radiogroup" aria-label="Category">
              {EXPENSE_CATEGORIES.map((c) => (
                <button key={c.key} type="button" role="radio" aria-checked={category === c.key} className={`when-chip cat-chip ${category === c.key ? 'on' : ''}`} onClick={() => setCategory(c.key)}>
                  <span className="cat-dot" style={{ background: c.color }} aria-hidden /> {c.label}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Notes (optional)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={2000} />
          </label>
          <div className="field">
            <span>Receipt (optional)</span>
            <div className="option-photo-edit">
              {shown ? <img src={shown} alt="Receipt" className="option-photo" /> : <div className="option-photo option-photo-empty" aria-hidden />}
              <div className="option-photo-buttons">
                <button type="button" className="btn small" onClick={() => fileInput.current?.click()}>
                  <ImagePlus size={16} aria-hidden /> {shown ? 'Replace' : 'Add a photo'}
                </button>
                {shown && (
                  <button type="button" className="btn small ghost" onClick={() => setReceipt(expense?.receipt ? { kind: 'remove' } : { kind: 'keep' })}>
                    Remove
                  </button>
                )}
              </div>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files)} />
            </div>
          </div>
          {problem && description.trim() && amount.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          {expense && (
            <button className="btn ghost danger-text spacer-right" onClick={() => setConfirmDelete(true)} disabled={busy || !exp.online}>
              <Trash2 size={16} aria-hidden /> Delete
            </button>
          )}
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !exp.online}>
            {busy ? 'Saving…' : expense ? 'Save' : 'Add expense'}
          </button>
        </div>
      </div>
      {expense && (
        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          title="Delete this expense?"
          body={`“${expense.description}” (${formatMoney(expense.amountCents)}) will be removed for both of you, and the balance will change. This can’t be undone.`}
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            if (await exp.deleteExpense(expense)) onClose()
          }}
        />
      )}
    </Dialog>
  )
}

/** Record a payment between you that evens things out; prefilled with the current balance. */
export function SettleDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const exp = useExpenses()
  const { me, partner } = useSession()
  const [fromMe, setFromMe] = useState(true)
  const [amount, setAmount] = useState('')
  const [on, setOn] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useOnOpen(open, () => {
    setFromMe(exp.balance <= 0) // whoever owes pays
    setAmount(moneyInput(Math.abs(exp.balance) || null))
    setOn(todayISO())
    setNote('')
  })
  if (!me || !partner) return null
  const total = cents(amount)
  const problem = total === null || total <= 0 ? 'Enter the amount paid.' : !on ? 'Pick a date.' : null
  const save = async () => {
    setBusy(true)
    const done = await exp.settleUp({ amountCents: total!, paidBy: fromMe ? me.userId : partner.userId, paidTo: fromMe ? partner.userId : me.userId, settledOn: on, note: note.trim() || null })
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} title="Settle up">
      <div className="place-form">
        <div className="place-fields">
          <div className="chip-row" role="radiogroup" aria-label="Who paid whom">
            <button type="button" role="radio" aria-checked={fromMe} className={`when-chip ${fromMe ? 'on' : ''}`} onClick={() => setFromMe(true)}>
              I paid {partner.displayName}
            </button>
            <button type="button" role="radio" aria-checked={!fromMe} className={`when-chip ${!fromMe ? 'on' : ''}`} onClick={() => setFromMe(false)}>
              {partner.displayName} paid me
            </button>
          </div>
          <div className="event-when">
            <label className="field">
              <span>Amount</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={on} max={todayISO()} onChange={(e) => setOn(e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Note (optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="e.g. Bank transfer" />
          </label>
          {problem && amount.trim() && <small className="form-error">{problem}</small>}
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={() => void save()} disabled={busy || !!problem || !exp.online}>
            {busy ? 'Saving…' : 'Record payment'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/** A settle-up from the history: shown, and can be deleted. */
export function SettlementDialog({ settlement, onClose }: { settlement: Settlement | null; onClose(): void }) {
  const exp = useExpenses()
  const { memberById, user } = useSession()
  if (!settlement) return null
  const name = (id: string) => (id === user?.id ? 'You' : (memberById(id)?.displayName ?? 'Someone'))
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Delete this settle-up?"
      body={`${name(settlement.paidBy)} paid ${name(settlement.paidTo).replace(/^You$/, 'you')} ${formatMoney(settlement.amountCents)} on ${formatDate(settlement.settledOn)}${settlement.note ? ` (${settlement.note})` : ''}. Deleting it changes the balance for both of you.`}
      confirmLabel="Delete"
      danger
      onConfirm={async () => {
        await exp.deleteSettlement(settlement)
        onClose()
      }}
    />
  )
}
