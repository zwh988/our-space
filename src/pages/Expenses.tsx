import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Handshake, List, PieChart, Plus, Receipt, Wallet } from 'lucide-react'
import type { Expense, ExpenseCategory, Settlement } from '../lib/types'
import { balanceLabel, categoryTotals, effectLabel, EXPENSE_CATEGORIES, expenseCategory, history, splitLabel } from '../lib/expenses'
import { formatMoney } from '../lib/money'
import { shiftMonth } from '../lib/calendar'
import { formatDate, monthLabel, todayISO } from '../lib/format'
import { ExpensesProvider, useExpenses } from '../state/Expenses'
import { useSession } from '../state/Session'
import { useQueryState } from '../state/useParams'
import { ListToolbar, ResultCount } from '../components/ListToolbar'
import { EmptyState } from '../components/EmptyState'
import { Loading, ReceiptArt } from '../components/Illustrations'
import { ExpenseDialog, SettleDialog, SettlementDialog } from '../components/ExpenseForms'

/** The Household page's live card. */
export function ExpensesCard() {
  const exp = useExpenses()
  const { partner } = useSession()
  const month = todayISO().slice(0, 7)
  const spent = exp.data.expenses.filter((e) => e.spentOn.startsWith(month)).reduce((n, e) => n + e.amountCents, 0)
  return (
    <Link to="/household/expenses" className="placeholder-card live-card">
      <div className="placeholder-icon" style={{ background: 'var(--mint-soft)' }}>
        <Wallet size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>Expenses</h3>
          <ArrowRight size={18} aria-hidden />
        </div>
        <p>Who paid, who owes, all square.</p>
        <p className="muted small">
          {partner ? balanceLabel(exp.balance, partner.displayName) : 'Just you so far'} · {formatMoney(spent)} this month
        </p>
      </div>
    </Link>
  )
}

/** Home's balance card (it brings its own data, since Home is outside the Household routes). Hidden until there's an expense. */
export function BalanceHomeCard() {
  return (
    <ExpensesProvider>
      <BalanceInner />
    </ExpensesProvider>
  )
}

function BalanceInner() {
  const exp = useExpenses()
  const { partner } = useSession()
  if (!partner || exp.data.expenses.length === 0) return null
  return (
    <section className="card balance-card">
      <div className="card-head">
        <h2>Expenses</h2>
        <Link to="/household/expenses" className="link">
          See all
        </Link>
      </div>
      <p className={`balance-figure ${exp.balance < 0 ? 'owe' : ''}`}>{balanceLabel(exp.balance, partner.displayName)}</p>
    </section>
  )
}

/** Household → Expenses: the balance, then the history by month or a month's spending by category. */
export function ExpensesPage() {
  const exp = useExpenses()
  const { user, partner } = useSession()
  const [view, setView] = useQueryState('view', 'history')
  const [category, setCategory] = useQueryState('cat')
  const [payer, setPayer] = useQueryState('paid')
  const [shared, setShared] = useQueryState('shared')
  const [editing, setEditing] = useState<{ expense?: Expense } | null>(null)
  const [settling, setSettling] = useState(false)
  const [settlement, setSettlement] = useState<Settlement | null>(null)
  const me = user?.id ?? ''

  return (
    <div className="page expenses-page">
      <header className="section-head">
        <div className="section-head-text">
          <h1>Expenses</h1>
          <p className="page-lead">Who paid, who owes, all square.</p>
        </div>
        <div className="section-head-art">
          <ReceiptArt />
        </div>
      </header>

      {!exp.loaded ? (
        <Loading label="Loading expenses" />
      ) : (
        <>
          {partner && (
            <section className={`balance-panel ${exp.balance < 0 ? 'owe' : exp.balance > 0 ? 'owed' : ''}`} aria-label="Balance">
              <p className="balance-figure">{balanceLabel(exp.balance, partner.displayName)}</p>
              <button className="btn" onClick={() => setSettling(true)} disabled={!exp.online || exp.balance === 0}>
                <Handshake size={18} aria-hidden /> Settle up
              </button>
            </section>
          )}

          <div className="subnav-row">
            <nav className="subnav" aria-label="Expenses view">
              <button className={`subnav-item ${view !== 'month' ? 'active' : ''}`} aria-pressed={view !== 'month'} onClick={() => setView('history')}>
                <List size={18} aria-hidden /> History
              </button>
              <button className={`subnav-item ${view === 'month' ? 'active' : ''}`} aria-pressed={view === 'month'} onClick={() => setView('month')}>
                <PieChart size={18} aria-hidden /> By category
              </button>
            </nav>
            <button className="btn primary add-btn" onClick={() => setEditing({})} disabled={!exp.online}>
              <Plus size={18} aria-hidden /> Add an expense
            </button>
          </div>

          {view === 'month' ? (
            <MonthView me={me} />
          ) : (
            <History
              me={me}
              partnerName={partner?.displayName ?? ''}
              category={category}
              setCategory={setCategory}
              payer={payer}
              setPayer={setPayer}
              shared={shared}
              setShared={setShared}
              onEdit={(e) => setEditing({ expense: e })}
              onSettlement={setSettlement}
              onAdd={() => setEditing({})}
            />
          )}
        </>
      )}

      <ExpenseDialog open={!!editing} onClose={() => setEditing(null)} expense={editing?.expense} />
      <SettleDialog open={settling} onClose={() => setSettling(false)} />
      <SettlementDialog settlement={settlement} onClose={() => setSettlement(null)} />
    </div>
  )
}

function History(props: {
  me: string
  partnerName: string
  category: string
  setCategory(v: string): void
  payer: string
  setPayer(v: string): void
  shared: string
  setShared(v: string): void
  onEdit(e: Expense): void
  onSettlement(s: Settlement): void
  onAdd(): void
}) {
  const { me, partnerName, category, payer, shared } = props
  const exp = useExpenses()
  const { memberById } = useSession()
  const filtering = !!(category || payer || shared)
  const all = history(exp.data)
  const rows = all.filter((h) => {
    if (!filtering) return true
    if (h.kind === 'settlement') return false
    const e = h.item
    return (!category || e.category === category) && (!payer || (payer === 'me' ? e.paidBy === me : e.paidBy !== me)) && (!shared || (shared === 'yes' ? e.otherShareCents > 0 : e.otherShareCents === 0))
  })
  const months: { key: string; rows: typeof rows }[] = []
  for (const r of rows) {
    const key = r.on.slice(0, 7)
    if (months[months.length - 1]?.key !== key) months.push({ key, rows: [] })
    months[months.length - 1].rows.push(r)
  }

  if (all.length === 0) {
    return (
      <EmptyState
        art={<ReceiptArt />}
        title="No expenses yet"
        action={
          <button className="btn primary" onClick={props.onAdd} disabled={!exp.online}>
            <Plus size={18} aria-hidden /> Add an expense
          </button>
        }
      >
        Add what you spend together — groceries, bills, dinners — and who paid. The balance shows who owes whom.
      </EmptyState>
    )
  }

  const name = (id: string) => (id === me ? 'You' : (memberById(id)?.displayName ?? 'Someone'))
  return (
    <>
      <ListToolbar
        activeFilters={[category, payer, shared].filter(Boolean).length}
        onClearFilters={() => {
          props.setCategory('')
          props.setPayer('')
          props.setShared('')
        }}
      >
        <label className="field inline">
          <span>Category</span>
          <select value={category} onChange={(e) => props.setCategory(e.target.value as ExpenseCategory | '')}>
            <option value="">Any category</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {partnerName && (
          <label className="field inline">
            <span>Paid by</span>
            <select value={payer} onChange={(e) => props.setPayer(e.target.value)}>
              <option value="">Either of us</option>
              <option value="me">Me</option>
              <option value="partner">{partnerName}</option>
            </select>
          </label>
        )}
        <label className="field inline">
          <span>Shared</span>
          <select value={shared} onChange={(e) => props.setShared(e.target.value)}>
            <option value="">Shared or not</option>
            <option value="yes">Shared</option>
            <option value="no">Not shared</option>
          </select>
        </label>
      </ListToolbar>
      {filtering && <ResultCount shown={rows.length} total={exp.data.expenses.length} one="expense" many="expenses" />}
      {filtering && rows.length === 0 && <EmptyState art={<ReceiptArt />} title="No expenses match these filters" />}

      {months.map((m) => {
        const spent = m.rows.reduce((n, r) => n + (r.kind === 'expense' ? r.item.amountCents : 0), 0)
        return (
          <section key={m.key} className="task-group expense-month" aria-label={monthLabel(m.key)}>
            <h2 className="group-title">
              {monthLabel(m.key)} · {formatMoney(spent)}
            </h2>
            <ul className="task-list">
              {m.rows.map((r) =>
                r.kind === 'expense' ? (
                  <ExpenseRow key={r.item.id} e={r.item} me={me} partnerName={partnerName} onOpen={() => props.onEdit(r.item)} />
                ) : (
                  <li key={r.item.id} className="task-item expense-item settle-item">
                    <button className="task-open" onClick={() => props.onSettlement(r.item)}>
                      <strong>
                        <Handshake size={16} aria-hidden /> {name(r.item.paidBy)} paid {name(r.item.paidTo).replace(/^You$/, 'you')} {formatMoney(r.item.amountCents)}
                      </strong>
                      <span className="task-meta">
                        <span>Settle-up · {formatDate(r.item.settledOn, { day: 'numeric', month: 'short' })}</span>
                        {r.item.note && <span>{r.item.note}</span>}
                      </span>
                    </button>
                  </li>
                ),
              )}
            </ul>
          </section>
        )
      })}
    </>
  )
}

function ExpenseRow({ e, me, partnerName, onOpen }: { e: Expense; me: string; partnerName: string; onOpen(): void }) {
  const cat = expenseCategory(e.category)
  const effect = effectLabel(e, me)
  return (
    <li className="task-item expense-item">
      <button className="task-open" onClick={onOpen}>
        <strong>
          <span className="cat-dot" style={{ background: cat.color }} aria-hidden /> {e.description}
          {e.receipt && <Receipt size={14} aria-label="Has a receipt" className="expense-receipt-icon" />}
        </strong>
        <span className="task-meta">
          <span>{formatDate(e.spentOn, { day: 'numeric', month: 'short' })}</span>
          {partnerName && <span>{splitLabel(e, me, partnerName)}</span>}
        </span>
      </button>
      <span className="reno-amount">
        {formatMoney(e.amountCents)}
        {effect && <small className={effect.lent ? 'expense-lent' : 'expense-owe'}>{effect.text}</small>}
      </span>
    </li>
  )
}

function MonthView({ me }: { me: string }) {
  const exp = useExpenses()
  const [month, setMonth] = useQueryState('month', todayISO().slice(0, 7))
  const [mine, setMine] = useQueryState('mine')
  const totals = categoryTotals(exp.data.expenses, month, mine ? me : undefined)
  const sum = totals.reduce((n, t) => n + t.total, 0)
  const max = Math.max(1, ...totals.map((t) => t.total))
  return (
    <section className="expense-month-view" aria-label={`Spending in ${monthLabel(month)}`}>
      <div className="cal-month-bar">
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
          <ChevronLeft size={22} />
        </button>
        <h2>{monthLabel(month)}</h2>
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
          <ChevronRight size={22} />
        </button>
      </div>
      <div className="chip-row" role="radiogroup" aria-label="Count">
        <button type="button" role="radio" aria-checked={!mine} className={`when-chip ${!mine ? 'on' : ''}`} onClick={() => setMine('')}>
          Everything
        </button>
        <button type="button" role="radio" aria-checked={!!mine} className={`when-chip ${mine ? 'on' : ''}`} onClick={() => setMine('yes')}>
          Just my part
        </button>
      </div>
      <p className="expense-month-total">
        <strong>{formatMoney(sum)}</strong> {mine ? 'your part' : 'spent'}
      </p>
      {totals.length === 0 ? (
        <p className="muted">Nothing spent this month.</p>
      ) : (
        <ul className="expense-cats">
          {totals.map((t) => {
            const c = expenseCategory(t.key)
            return (
              <li key={t.key}>
                <span className="expense-cat-name">
                  <span className="cat-dot" style={{ background: c.color }} aria-hidden /> {c.label}
                </span>
                <span className="expense-cat-bar" aria-hidden>
                  <span style={{ width: `${(t.total / max) * 100}%`, background: c.color }} />
                </span>
                <span className="expense-cat-total">{formatMoney(t.total)}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
