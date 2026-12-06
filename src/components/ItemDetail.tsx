import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ExternalLink, Pencil, Plus, Receipt, Ruler, ShoppingBag, Trash2, Undo2, X } from 'lucide-react'
import type { Member, RenovationItem, RenovationProduct } from '../lib/types'
import { formatMoney, itemPlanned, itemStatus, priceVsBudget, STATUS_LABEL, varianceLabel } from '../lib/renovation'
import { formatDate } from '../lib/format'
import { RENOVATION_BUCKET, useRenovation } from '../state/Renovation'
import { useSession } from '../state/Session'
import { ConfirmDialog } from './Dialog'
import { PhotoViewer, StoredPhoto } from './Photos'
import { PixelAvatar } from './PixelAvatar'
import { RenovationArt } from './Illustrations'
import { BoughtDialog, ItemDialog, OptionDialog } from './RenovationForms'

/** Item detail: a side panel on wide screens, a full-screen sheet on narrow ones (CSS). */
export function ItemDetail({ itemId, onClose }: { itemId: string; onClose(): void }) {
  const reno = useRenovation()
  const item = reno.item(itemId)

  useEffect(() => {
    // Escape closes the detail, unless a dialog is open on top of it: then Escape is the dialog's.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <aside className="detail" aria-label="Item details">
      <div className="detail-bar">
        <button className="icon-btn detail-back" onClick={onClose} aria-label="Back">
          <ArrowLeft size={22} />
        </button>
        <span className="detail-bar-title">{item?.name ?? ''}</span>
        <button className="icon-btn detail-close" onClick={onClose} aria-label="Close details">
          <X size={22} />
        </button>
      </div>
      <div className="detail-scroll">
        {item ? (
          <ItemBody key={item.id} item={item} onGone={onClose} />
        ) : (
          <div className="empty-state">
            <div className="empty-art">
              <RenovationArt label="" />
            </div>
            <h3>{reno.loaded ? 'This item isn’t on the list any more' : 'Loading…'}</h3>
          </div>
        )}
      </div>
    </aside>
  )
}

function ItemBody({ item, onGone }: { item: RenovationItem; onGone(): void }) {
  const reno = useRenovation()
  const { me, partner } = useSession()
  const [editOpen, setEditOpen] = useState(false)
  const [boughtOpen, setBoughtOpen] = useState(false)
  const [optionEdit, setOptionEdit] = useState<{ option?: RenovationProduct } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [viewing, setViewing] = useState<string | null>(null)
  const room = reno.room(item.roomId)
  const options = reno.options(item.id)
  const chosen = item.chosenProductId ? reno.product(item.chosenProductId) : undefined
  const status = itemStatus(item)
  const planned = itemPlanned(item, chosen)

  return (
    <>
      <div className="place-hero place-hero-empty">
        <RenovationArt label="" />
      </div>

      <div className="detail-head no-poster">
        <h2>{item.name}</h2>
        <p className="detail-meta">{room?.name}</p>
      </div>

      <div className="detail-status">
        <span className={`status-pill reno-status-${status}`}>
          {status === 'bought' ? <Check size={16} aria-hidden /> : <ShoppingBag size={16} aria-hidden />} {STATUS_LABEL[status]}
          {status === 'bought' && ` · ${formatMoney(item.paidCents!)}${item.boughtOn ? ` on ${formatDate(item.boughtOn)}` : ''}`}
        </span>
      </div>

      <div className="detail-actions">
        {status === 'bought' ? (
          <>
            <button className="btn" disabled={!reno.online} onClick={() => setBoughtOpen(true)}>
              <Receipt size={18} aria-hidden /> Edit purchase
            </button>
            <button className="btn ghost" disabled={!reno.online} onClick={() => void reno.setBought(item, null, null)}>
              <Undo2 size={18} aria-hidden /> Not bought
            </button>
          </>
        ) : (
          <button className="btn primary" disabled={!reno.online} onClick={() => setBoughtOpen(true)}>
            <Check size={18} aria-hidden /> We bought it
          </button>
        )}
        <button className="btn ghost" disabled={!reno.online} onClick={() => setEditOpen(true)}>
          <Pencil size={18} aria-hidden /> Edit
        </button>
      </div>

      <dl className="task-facts">
        <dt>Budget</dt>
        <dd>{item.budgetCents === null ? 'None set' : formatMoney(item.budgetCents)}</dd>
        <dt>Expected</dt>
        <dd>
          {planned === null ? 'Not known yet' : formatMoney(planned)}
          {planned !== null && item.budgetCents !== null && planned !== item.budgetCents && (
            <span className={planned > item.budgetCents ? 'reno-over' : 'reno-under'}>({varianceLabel(planned - item.budgetCents)})</span>
          )}
        </dd>
      </dl>
      {item.notes && <p className="overview place-notes">{item.notes}</p>}

      <section className="reno-options" aria-label="Options">
        <div className="reno-section-head">
          <h3>Options</h3>
          <button className="btn small" disabled={!reno.online} onClick={() => setOptionEdit({})}>
            <Plus size={16} aria-hidden /> Add an option
          </button>
        </div>
        {options.length === 0 ? (
          <p className="muted">No options yet. Add the products you’re considering, with their price and a link.</p>
        ) : (
          <ul className="reno-option-list">
            {options.map((o) => (
              <OptionCard key={o.id} option={o} item={item} chosen={o.id === item.chosenProductId} onEdit={() => setOptionEdit({ option: o })} onView={setViewing} />
            ))}
          </ul>
        )}
      </section>

      <section className="reno-wants" aria-label="What each of you wants">
        <h3>What each of you wants</h3>
        {me && <WantsCard key={`me-${item.id}`} item={item} member={me} mine />}
        {partner && <WantsCard key={`p-${item.id}`} item={item} member={partner} mine={false} />}
      </section>

      <div className="detail-danger">
        <button className="btn ghost danger-text" disabled={!reno.online} onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} aria-hidden /> Delete this item
        </button>
      </div>

      <ItemDialog open={editOpen} onClose={() => setEditOpen(false)} item={item} />
      <BoughtDialog open={boughtOpen} onClose={() => setBoughtOpen(false)} item={item} />
      <OptionDialog open={!!optionEdit} onClose={() => setOptionEdit(null)} itemId={item.id} option={optionEdit?.option} />
      <PhotoViewer url={viewing} onClose={() => setViewing(null)} />
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this item?"
        body={`“${item.name}”${options.length ? ` and its ${options.length} ${options.length === 1 ? 'option' : 'options'}` : ''} will be removed for both of you. This can’t be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (await reno.deleteItem(item)) onGone()
        }}
      />
    </>
  )
}

function OptionCard({ option, item, chosen, onEdit, onView }: { option: RenovationProduct; item: RenovationItem; chosen: boolean; onEdit(): void; onView(url: string): void }) {
  const reno = useRenovation()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const diff = priceVsBudget(option, item)
  return (
    <li className={`reno-option ${chosen ? 'is-chosen' : ''}`}>
      {option.photo ? <StoredPhoto bucket={RENOVATION_BUCKET} path={option.photo} alt={option.name} className="reno-option-photo" onClick={onView} /> : null}
      <div className="reno-option-body">
        <strong>{option.name}</strong>
        <span className="task-meta">
          {option.priceCents !== null && <span className="reno-price">{formatMoney(option.priceCents)}</span>}
          {diff !== null && <span className={diff > 0 ? 'reno-over' : 'reno-under'}>{varianceLabel(diff)}</span>}
          {option.dimensions && (
            <span>
              <Ruler size={14} aria-hidden /> {option.dimensions}
            </span>
          )}
        </span>
        {option.notes && <p className="reno-option-notes">{option.notes}</p>}
        <div className="reno-option-actions">
          {chosen ? (
            <button className="btn small on" aria-pressed disabled={!reno.online} onClick={() => void reno.choose(item, null)}>
              <Check size={16} aria-hidden /> Chosen
            </button>
          ) : (
            <button className="btn small" aria-pressed={false} disabled={!reno.online} onClick={() => void reno.choose(item, option.id)}>
              Choose this
            </button>
          )}
          {option.link && (
            <a className="btn small ghost" href={option.link} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} aria-hidden /> Open link
            </a>
          )}
          <button className="icon-btn" aria-label={`Edit ${option.name}`} disabled={!reno.online} onClick={onEdit}>
            <Pencil size={18} />
          </button>
          <button className="icon-btn" aria-label={`Delete ${option.name}`} disabled={!reno.online} onClick={() => setConfirmDelete(true)}>
            <Trash2 size={18} />
          </button>
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this option?"
        body={`“${option.name}” will be removed${chosen ? ', and the item will have no choice' : ''}. This can’t be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          await reno.deleteOption(option)
        }}
      />
    </li>
  )
}

/** One person's must-haves and nice-to-haves; only your own can be edited. */
function WantsCard({ item, member, mine }: { item: RenovationItem; member: Member; mine: boolean }) {
  const reno = useRenovation()
  const want = reno.wants(item.id).find((w) => w.userId === member.userId)
  const [editing, setEditing] = useState(false)
  const [must, setMust] = useState('')
  const [nice, setNice] = useState('')
  const [busy, setBusy] = useState(false)
  const start = () => {
    setMust(want?.mustHave ?? '')
    setNice(want?.niceToHave ?? '')
    setEditing(true)
  }
  const save = async () => {
    setBusy(true)
    const done = await reno.saveMyWants(item.id, must.trim() || null, nice.trim() || null)
    setBusy(false)
    if (done) setEditing(false)
  }
  return (
    <div className="reno-want">
      <div className="reno-want-head">
        <PixelAvatar avatar={member.avatar} size={22} />
        <strong>{mine ? `You (${member.displayName})` : member.displayName}</strong>
        {mine && !editing && (
          <button className="btn small ghost" disabled={!reno.online} onClick={start}>
            <Pencil size={14} aria-hidden /> {want ? 'Edit' : 'Add'}
          </button>
        )}
      </div>
      {editing ? (
        <div className="place-fields">
          <label className="field">
            <span>Must-haves</span>
            <textarea value={must} onChange={(e) => setMust(e.target.value)} rows={2} maxLength={2000} placeholder="What it has to have or do" />
          </label>
          <label className="field">
            <span>Nice to have</span>
            <textarea value={nice} onChange={(e) => setNice(e.target.value)} rows={2} maxLength={2000} placeholder="What would make it even better" />
          </label>
          <div className="row-end">
            <button className="btn ghost" onClick={() => setEditing(false)} disabled={busy}>
              Cancel
            </button>
            <button className="btn primary" onClick={() => void save()} disabled={busy || !reno.online}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : want ? (
        <dl className="reno-want-list">
          {want.mustHave && (
            <>
              <dt>Must-haves</dt>
              <dd>{want.mustHave}</dd>
            </>
          )}
          {want.niceToHave && (
            <>
              <dt>Nice to have</dt>
              <dd>{want.niceToHave}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="muted small">{mine ? 'Nothing noted yet.' : 'Nothing noted.'}</p>
      )}
    </div>
  )
}
