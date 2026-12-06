import type { Expense, ExpenseCategory, ExpenseData, ExpenseSplit, Settlement } from './types'
import { formatMoney } from './money'

export const EXPENSE_CATEGORIES: { key: ExpenseCategory; label: string; color: string }[] = [
  { key: 'groceries', label: 'Groceries', color: 'var(--mint)' },
  { key: 'eating_out', label: 'Eating out', color: 'var(--tangerine)' },
  { key: 'home', label: 'Home & bills', color: 'var(--sky)' },
  { key: 'transport', label: 'Transport', color: 'var(--grape)' },
  { key: 'travel', label: 'Travel', color: 'var(--sun)' },
  { key: 'fun', label: 'Fun', color: 'var(--pink)' },
  { key: 'gifts', label: 'Gifts', color: '#b98bb0' },
  { key: 'health', label: 'Health', color: '#7fb3a8' },
  { key: 'other', label: 'Other', color: 'var(--ink-3)' },
]

export const expenseCategory = (key: ExpenseCategory) => EXPENSE_CATEGORIES.find((c) => c.key === key) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1]

/** Half each; the person who paid keeps an odd cent (the other owes the smaller half). */
export const halfOf = (amount: number) => Math.floor(amount / 2)

/** The other person's share for a split. `custom` is used as given (clamped to 0…amount). */
export function otherShare(split: ExpenseSplit, amount: number, custom = 0): number {
  if (split === 'equal') return halfOf(amount)
  if (split === 'other') return amount
  if (split === 'none') return 0
  return Math.min(amount, Math.max(0, Math.round(custom)))
}

/** What I spent on an expense: my part of it, whoever paid. */
export function myPart(e: Expense, me: string): number {
  return e.paidBy === me ? e.amountCents - e.otherShareCents : e.otherShareCents
}

/**
 * The balance between the two of us, from my side: positive = my partner owes me, negative = I owe them.
 * Expenses I paid add their share; theirs subtract it; a payment I made to them adds, theirs to me subtracts.
 */
export function balanceFor(data: ExpenseData, me: string): number {
  let n = 0
  for (const e of data.expenses) n += e.paidBy === me ? e.otherShareCents : -e.otherShareCents
  for (const s of data.settlements) n += s.paidBy === me ? s.amountCents : -s.amountCents
  return n
}

/** "Sam owes you $42.50" / "You owe Sam $42.50" / "You're all square". */
export function balanceLabel(balance: number, partnerName: string): string {
  if (balance === 0) return 'You’re all square'
  return balance > 0 ? `${partnerName} owes you ${formatMoney(balance)}` : `You owe ${partnerName} ${formatMoney(-balance)}`
}

/** How an expense was split, from my side: "You paid · split equally", "Sam paid · for you". */
export function splitLabel(e: Expense, me: string, partnerName: string): string {
  const mine = e.paidBy === me
  const who = mine ? 'You paid' : `${partnerName} paid`
  const how =
    e.split === 'equal'
      ? 'split equally'
      : e.split === 'none'
        ? 'not shared'
        : e.split === 'other'
          ? mine
            ? `for ${partnerName}`
            : 'for you'
          : `${mine ? `${partnerName}’s` : 'your'} share ${formatMoney(e.otherShareCents)}`
  return `${who} · ${how}`
}

/** What this expense does to the balance, from my side: "you lent $40.00" / "you owe $40.00" / null when nothing. */
export function effectLabel(e: Expense, me: string): { text: string; lent: boolean } | null {
  if (e.otherShareCents === 0) return null
  return e.paidBy === me ? { text: `you lent ${formatMoney(e.otherShareCents)}`, lent: true } : { text: `you owe ${formatMoney(e.otherShareCents)}`, lent: false }
}

/** One line in the history: an expense or a settle-up, newest first. */
export type HistoryEntry = { kind: 'expense'; on: string; item: Expense } | { kind: 'settlement'; on: string; item: Settlement }

export function history(data: ExpenseData): HistoryEntry[] {
  const rows: HistoryEntry[] = [
    ...data.expenses.map((e) => ({ kind: 'expense' as const, on: e.spentOn, item: e })),
    ...data.settlements.map((s) => ({ kind: 'settlement' as const, on: s.settledOn, item: s })),
  ]
  return rows.sort((a, b) => b.on.localeCompare(a.on) || b.item.createdAt.localeCompare(a.item.createdAt))
}

/** Spending per category for one month ("YYYY-MM"), biggest first. `mine` counts only my part. */
export function categoryTotals(expenses: Expense[], month: string, me?: string): { key: ExpenseCategory; total: number }[] {
  const totals = new Map<ExpenseCategory, number>()
  for (const e of expenses) {
    if (e.spentOn.slice(0, 7) !== month) continue
    const n = me ? myPart(e, me) : e.amountCents
    if (n) totals.set(e.category, (totals.get(e.category) ?? 0) + n)
  }
  return [...totals].map(([key, total]) => ({ key, total })).sort((a, b) => b.total - a.total)
}

export const SPLIT_LABEL: Record<ExpenseSplit, string> = { equal: 'Split equally', custom: 'Custom split', other: 'For the other person', none: 'Not shared' }
