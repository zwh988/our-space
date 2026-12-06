import { lazy, Suspense, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { ArrowRight, FileUp, Hammer, Pencil, Plus } from 'lucide-react'
import type { RenovationItem, RenovationRoom } from '../lib/types'
import { formatMoney, itemPlanned, itemStatus, STATUS_LABEL, type ItemStatus, type Totals } from '../lib/renovation'
import { RenovationProvider, useRenovation } from '../state/Renovation'
import { useDetailParam, useQueryState } from '../state/useParams'
import { ListToolbar, ResultCount } from '../components/ListToolbar'
import { EmptyState } from '../components/EmptyState'
import { Loading, RenovationArt } from '../components/Illustrations'
import { ItemDetail } from '../components/ItemDetail'
import { ItemDialog, RoomDialog } from '../components/RenovationForms'

const ImportDialog = lazy(() => import('../components/RenovationImport').then((m) => ({ default: m.ImportDialog })))

/** Household routes: the renovation data loads only once you're in this part of the app. */
export function RenovationScope() {
  return (
    <RenovationProvider>
      <Outlet />
    </RenovationProvider>
  )
}

/** The Household page's live card. */
export function RenovationCard() {
  const reno = useRenovation()
  const { all } = reno.totals
  return (
    <Link to="/household/renovation" className="placeholder-card live-card">
      <div className="placeholder-icon" style={{ background: 'var(--sun-soft)' }}>
        <Hammer size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>Renovation</h3>
          <ArrowRight size={18} aria-hidden />
        </div>
        <p>Rooms, what each needs, options and budgets.</p>
        <p className="muted small">
          {all.items} {all.items === 1 ? 'item' : 'items'} · {all.bought} bought{all.budget ? ` · ${formatMoney(all.spent)} of ${formatMoney(all.budget)} spent` : ''}
        </p>
      </div>
    </Link>
  )
}

/** Spent and expected against the budget, as a bar and three figures. */
function BudgetBar({ t, compact = false }: { t: Totals; compact?: boolean }) {
  const scale = Math.max(t.budget, t.planned, 1)
  const over = t.budget > 0 && t.planned > t.budget
  return (
    <div className={`reno-bar-wrap ${compact ? 'compact' : ''}`}>
      {!compact && (
        <dl className="reno-figures">
          <div>
            <dt>Budget</dt>
            <dd>{t.budget ? formatMoney(t.budget) : '—'}</dd>
          </div>
          <div>
            <dt>Expected</dt>
            <dd className={over ? 'reno-over' : ''}>{formatMoney(t.planned)}</dd>
          </div>
          <div>
            <dt>Spent</dt>
            <dd>{formatMoney(t.spent)}</dd>
          </div>
        </dl>
      )}
      <div className="reno-bar" role="img" aria-label={`${formatMoney(t.spent)} spent, ${formatMoney(t.planned)} expected${t.budget ? `, budget ${formatMoney(t.budget)}` : ''}`}>
        <span className={`reno-bar-planned ${over ? 'over' : ''}`} style={{ width: `${(t.planned / scale) * 100}%` }} />
        <span className="reno-bar-spent" style={{ width: `${(t.spent / scale) * 100}%` }} />
        {t.budget > 0 && <span className="reno-bar-budget" style={{ left: `${(t.budget / scale) * 100}%` }} />}
      </div>
    </div>
  )
}

/** Household → Renovation: rooms with their items; the item detail beside (or over) the list. */
export function RenovationPage() {
  const reno = useRenovation()
  const { id, open, close } = useDetailParam('i')
  const [status, setStatus] = useQueryState('status')
  const [roomFilter, setRoomFilter] = useQueryState('room')
  const [overOnly, setOverOnly] = useQueryState('over')
  const [roomEdit, setRoomEdit] = useState<{ room?: RenovationRoom } | null>(null)
  const [itemAdd, setItemAdd] = useState<{ roomId?: string } | null>(null)
  const [importing, setImporting] = useState(false)

  const isOver = (i: RenovationItem) => {
    const p = itemPlanned(i, i.chosenProductId ? reno.product(i.chosenProductId) : undefined)
    return p !== null && i.budgetCents !== null && p > i.budgetCents
  }
  const rooms = reno.rooms.filter((r) => !roomFilter || r.id === roomFilter)
  const groups = rooms.map((r) => ({ room: r, items: reno.itemsIn(r.id).filter((i) => (!status || itemStatus(i) === status) && (!overOnly || isOver(i))) }))
  const total = reno.data.items.length
  const shown = groups.reduce((n, g) => n + g.items.length, 0)
  const filtering = !!(status || roomFilter || overOnly)
  const activeFilters = [status, roomFilter, overOnly].filter(Boolean).length
  const clearFilters = () => {
    setStatus('')
    setRoomFilter('')
    setOverOnly('')
  }

  return (
    <div className={`list-detail ${id ? 'has-detail' : ''}`}>
      <div className="list-pane">
        <header className="section-head">
          <div className="section-head-text">
            <h1>Renovation</h1>
            <p className="page-lead">Every room, what it needs, the options and what it all costs.</p>
          </div>
          <div className="section-head-art">
            <RenovationArt />
          </div>
        </header>

        {!reno.loaded ? (
          <Loading label="Loading the renovation" />
        ) : reno.rooms.length === 0 ? (
          <EmptyState
            art={<RenovationArt />}
            title="Nothing planned yet"
            action={
              <div className="row-wrap">
                <button className="btn primary" onClick={() => setRoomEdit({})} disabled={!reno.online}>
                  <Plus size={18} aria-hidden /> Add a room
                </button>
                <button className="btn" onClick={() => setImporting(true)} disabled={!reno.online}>
                  <FileUp size={18} aria-hidden /> Import from Airtable
                </button>
              </div>
            }
          >
            Start with the rooms and their budgets, then add what each room needs and the options you’re considering. Already tracking it in Airtable? Import the CSVs.
          </EmptyState>
        ) : (
          <>
            <section className="reno-summary" aria-label="The whole home">
              <BudgetBar t={reno.totals.all} />
              {reno.totals.all.unpriced > 0 && (
                <p className="muted small">
                  {reno.totals.all.unpriced} {reno.totals.all.unpriced === 1 ? 'item has' : 'items have'} no budget or price yet, so {reno.totals.all.unpriced === 1 ? 'it isn’t' : 'they aren’t'} in the expected total.
                </p>
              )}
            </section>

            <div className="subnav-row">
              <button className="btn primary add-btn" onClick={() => setItemAdd({})} disabled={!reno.online}>
                <Plus size={18} aria-hidden /> Add an item
              </button>
              <button className="btn" onClick={() => setRoomEdit({})} disabled={!reno.online}>
                <Plus size={18} aria-hidden /> Add a room
              </button>
            </div>

            <ListToolbar activeFilters={activeFilters} onClearFilters={clearFilters}>
              <label className="field inline">
                <span>Room</span>
                <select value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}>
                  <option value="">All rooms</option>
                  {reno.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field inline">
                <span>Status</span>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">Any status</option>
                  {(Object.keys(STATUS_LABEL) as ItemStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="check-row">
                <input type="checkbox" checked={overOnly === 'yes'} onChange={(e) => setOverOnly(e.target.checked ? 'yes' : '')} />
                <span>Over budget only</span>
              </label>
            </ListToolbar>
            {filtering && <ResultCount shown={shown} total={total} one="item" many="items" />}

            {groups.map(({ room, items }) =>
              filtering && items.length === 0 ? null : (
                <RoomGroup key={room.id} room={room} items={items} filtering={filtering} onOpen={open} onEditRoom={() => setRoomEdit({ room })} onAddItem={() => setItemAdd({ roomId: room.id })} />
              ),
            )}
            {filtering && shown === 0 && <EmptyState art={<RenovationArt />} title="No items match these filters" />}

            <p className="reno-import-link">
              <button className="btn small ghost" onClick={() => setImporting(true)} disabled={!reno.online}>
                <FileUp size={16} aria-hidden /> Import from Airtable
              </button>
            </p>
          </>
        )}
      </div>
      {id && (
        <div className="detail-host">
          <ItemDetail key={id} itemId={id} onClose={close} />
        </div>
      )}
      <RoomDialog open={!!roomEdit} onClose={() => setRoomEdit(null)} room={roomEdit?.room} />
      <ItemDialog open={!!itemAdd} onClose={() => setItemAdd(null)} roomId={itemAdd?.roomId} onAdded={open} />
      {importing && (
        <Suspense fallback={null}>
          <ImportDialog open={importing} onClose={() => setImporting(false)} />
        </Suspense>
      )}
    </div>
  )
}

function RoomGroup({
  room,
  items,
  filtering,
  onOpen,
  onEditRoom,
  onAddItem,
}: {
  room: RenovationRoom
  items: RenovationItem[]
  filtering: boolean
  onOpen(id: string): void
  onEditRoom(): void
  onAddItem(): void
}) {
  const reno = useRenovation()
  const t = reno.totals.byRoom.get(room.id)!
  const over = t.budget > 0 && t.planned > t.budget
  return (
    <section className="reno-room" aria-label={room.name}>
      <div className="reno-room-head">
        <div className="reno-room-title">
          <h2>{room.name}</h2>
          <span className={`muted small ${over ? 'reno-over' : ''}`}>
            {formatMoney(t.planned)} expected{t.budget ? ` of ${formatMoney(t.budget)}` : ''}
            {t.spent ? ` · ${formatMoney(t.spent)} spent` : ''}
          </span>
        </div>
        <button className="icon-btn" onClick={onEditRoom} aria-label={`Edit ${room.name}`} disabled={!reno.online}>
          <Pencil size={18} />
        </button>
        <button className="icon-btn" onClick={onAddItem} aria-label={`Add an item to ${room.name}`} disabled={!reno.online}>
          <Plus size={20} />
        </button>
      </div>
      {t.budget > 0 && <BudgetBar t={t} compact />}
      {items.length === 0 ? (
        !filtering && <p className="muted small">No items yet.</p>
      ) : (
        <ul className="task-list reno-items">
          {items.map((i) => (
            <ItemRow key={i.id} item={i} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </section>
  )
}

function ItemRow({ item, onOpen }: { item: RenovationItem; onOpen(id: string): void }) {
  const reno = useRenovation()
  const chosen = item.chosenProductId ? reno.product(item.chosenProductId) : undefined
  const options = reno.options(item.id).length
  const status = itemStatus(item)
  const planned = itemPlanned(item, chosen)
  const over = planned !== null && item.budgetCents !== null && planned > item.budgetCents
  return (
    <li className={`task-item reno-item reno-item-${status}`}>
      <button className="task-open" onClick={() => onOpen(item.id)}>
        <strong>{item.name}</strong>
        <span className="task-meta">
          <span className={`reno-chip reno-status-${status}`}>{STATUS_LABEL[status]}</span>
          {status === 'bought' ? (
            <span>Paid {formatMoney(item.paidCents!)}</span>
          ) : chosen ? (
            <span className="reno-chosen-name">{chosen.name}</span>
          ) : options ? (
            <span>
              {options} {options === 1 ? 'option' : 'options'}
            </span>
          ) : null}
        </span>
      </button>
      <span className={`reno-amount ${over ? 'reno-over' : ''}`}>
        {planned !== null ? formatMoney(planned) : '—'}
        {item.budgetCents !== null && planned !== item.budgetCents && <small>budget {formatMoney(item.budgetCents)}</small>}
      </span>
    </li>
  )
}
