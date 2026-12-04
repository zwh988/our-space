import { useState, type ReactNode } from 'react'
import { Dices, SlidersHorizontal } from 'lucide-react'
import { useSession } from '../state/Session'

/**
 * The picker button, sort menu and collapsible filters shared by the Food places, Date ideas, Tasks and Calendar pages.
 * The page supplies its own filter fields as children.
 */
export function ListToolbar({
  pickerLabel,
  onPick,
  sort,
  onSort,
  sorts,
  activeFilters,
  onClearFilters,
  children,
}: {
  /** The random-picker button; leave out for lists without one. */
  pickerLabel?: string
  onPick?(): void
  sort?: string
  onSort?(v: string): void
  /** Sort keys and labels (leave out for lists without a sort). A `partner` sort is hidden until there's a partner. */
  sorts?: Record<string, string>
  activeFilters: number
  onClearFilters(): void
  children: ReactNode
}) {
  const { partner } = useSession()
  const [showFilters, setShowFilters] = useState(false)
  return (
    <>
      <div className="toolbar">
        {pickerLabel && onPick && (
          <button className="btn picker-btn" onClick={onPick}>
            <Dices size={18} aria-hidden /> {pickerLabel}
          </button>
        )}
        <span className="spacer" />
        {sorts && onSort && (
          <label className="select-wrap">
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => onSort(e.target.value)}>
              {Object.entries(sorts)
                .filter(([k]) => k !== 'partner' || partner)
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
            </select>
          </label>
        )}
        <button className={`btn icon-text ${showFilters || activeFilters ? 'on' : ''}`} onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}>
          <SlidersHorizontal size={18} aria-hidden /> <span className="hide-compact">Filters</span>
          {activeFilters > 0 && <span className="count">{activeFilters}</span>}
        </button>
      </div>

      {showFilters && (
        <div className="filters">
          {children}
          {activeFilters > 0 && (
            <button className="btn ghost small" onClick={onClearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  )
}

/** "Added by" filter: either of us, me, or my partner. */
export function AddedByFilter({ value, onChange }: { value: string; onChange(v: string): void }) {
  const { me, partner } = useSession()
  return (
    <label className="field inline">
      <span>Added by</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Either of us</option>
        {me && <option value={me.userId}>Me ({me.displayName})</option>}
        {partner && <option value={partner.userId}>{partner.displayName}</option>}
      </select>
    </label>
  )
}

export function NeedsMyRatingFilter({ value, onChange }: { value: string; onChange(v: string): void }) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked ? '1' : '')} />
      <span>Needs my rating</span>
    </label>
  )
}

/** "3 places" or "2 of 3 places". */
export function ResultCount({ shown, total, one, many }: { shown: number; total: number; one: string; many: string }) {
  return <p className="result-count">{shown === total ? `${total} ${total === 1 ? one : many}` : `${shown} of ${total} ${many}`}</p>
}
