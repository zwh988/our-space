import { describe, expect, it } from 'vitest'
import { balanceFor, balanceLabel, categoryTotals, effectLabel, history, myPart, otherShare, splitLabel } from './expenses'
import type { Expense, ExpenseData, Settlement } from './types'

const ME = 'me'
const PARTNER = 'sam'

const expense = (p: Partial<Expense>): Expense => ({
  id: Math.random().toString(36),
  description: 'Thing',
  amountCents: 1000,
  spentOn: '2026-12-05',
  paidBy: ME,
  category: 'other',
  split: 'equal',
  otherShareCents: 500,
  notes: null,
  receipt: null,
  addedBy: ME,
  createdAt: '2026-12-05T10:00:00Z',
  ...p,
})
const settlement = (p: Partial<Settlement>): Settlement => ({
  id: Math.random().toString(36),
  amountCents: 1000,
  paidBy: PARTNER,
  paidTo: ME,
  settledOn: '2026-12-06',
  note: null,
  addedBy: PARTNER,
  createdAt: '2026-12-06T10:00:00Z',
  ...p,
})

describe('shares', () => {
  it('works out the other person’s share for each split', () => {
    expect(otherShare('equal', 1000)).toBe(500)
    expect(otherShare('equal', 1001)).toBe(500) // the payer keeps the odd cent
    expect(otherShare('other', 1001)).toBe(1001)
    expect(otherShare('none', 1001)).toBe(0)
    expect(otherShare('custom', 1000, 250)).toBe(250)
    expect(otherShare('custom', 1000, 1500)).toBe(1000)
    expect(otherShare('custom', 1000, -5)).toBe(0)
  })

  it('counts my part of each expense, whoever paid', () => {
    expect(myPart(expense({ amountCents: 1001, otherShareCents: 500 }), ME)).toBe(501)
    expect(myPart(expense({ paidBy: PARTNER, amountCents: 1001, otherShareCents: 500 }), ME)).toBe(500)
    expect(myPart(expense({ split: 'none', otherShareCents: 0 }), ME)).toBe(1000)
    expect(myPart(expense({ paidBy: PARTNER, split: 'none', otherShareCents: 0 }), ME)).toBe(0)
  })
})

describe('balance', () => {
  const data: ExpenseData = {
    expenses: [
      expense({ amountCents: 8000, otherShareCents: 4000 }), // Sam owes me 40
      expense({ paidBy: PARTNER, split: 'other', amountCents: 3000, otherShareCents: 3000 }), // I owe Sam 30
      expense({ paidBy: PARTNER, split: 'none', amountCents: 9900, otherShareCents: 0 }), // nothing
    ],
    settlements: [],
  }

  it('nets the shares in both directions', () => {
    expect(balanceFor(data, ME)).toBe(1000)
    expect(balanceFor(data, PARTNER)).toBe(-1000)
  })

  it('evens out with settle-ups', () => {
    const settled = { ...data, settlements: [settlement({ amountCents: 1000 })] }
    expect(balanceFor(settled, ME)).toBe(0)
    expect(balanceFor({ ...data, settlements: [settlement({ paidBy: ME, paidTo: PARTNER, amountCents: 500 })] }, ME)).toBe(1500)
  })

  it('says who owes whom', () => {
    expect(balanceLabel(4250, 'Sam')).toBe('Sam owes you $42.50')
    expect(balanceLabel(-4250, 'Sam')).toBe('You owe Sam $42.50')
    expect(balanceLabel(0, 'Sam')).toBe('You’re all square')
  })
})

describe('labels and lists', () => {
  it('describes a split from my side', () => {
    expect(splitLabel(expense({}), ME, 'Sam')).toBe('You paid · split equally')
    expect(splitLabel(expense({ paidBy: PARTNER, split: 'other', otherShareCents: 1000 }), ME, 'Sam')).toBe('Sam paid · for you')
    expect(splitLabel(expense({ split: 'other', otherShareCents: 1000 }), ME, 'Sam')).toBe('You paid · for Sam')
    expect(splitLabel(expense({ split: 'custom', otherShareCents: 300 }), ME, 'Sam')).toBe('You paid · Sam’s share $3')
    expect(splitLabel(expense({ paidBy: PARTNER, split: 'custom', otherShareCents: 300 }), ME, 'Sam')).toBe('Sam paid · your share $3')
    expect(splitLabel(expense({ split: 'none', otherShareCents: 0 }), ME, 'Sam')).toBe('You paid · not shared')
    expect(effectLabel(expense({}), ME)).toEqual({ text: 'you lent $5', lent: true })
    expect(effectLabel(expense({ paidBy: PARTNER }), ME)).toEqual({ text: 'you owe $5', lent: false })
    expect(effectLabel(expense({ split: 'none', otherShareCents: 0 }), ME)).toBeNull()
  })

  it('lists expenses and settle-ups newest first', () => {
    const a = expense({ description: 'a', spentOn: '2026-12-01' })
    const b = expense({ description: 'b', spentOn: '2026-12-07' })
    const s = settlement({ settledOn: '2026-12-03' })
    expect(history({ expenses: [a, b], settlements: [s] }).map((h) => h.item.id)).toEqual([b.id, s.id, a.id])
  })

  it('totals a month by category, all of it or just my part', () => {
    const list = [
      expense({ category: 'groceries', amountCents: 8000, otherShareCents: 4000 }),
      expense({ category: 'groceries', paidBy: PARTNER, amountCents: 2000, otherShareCents: 1000 }),
      expense({ category: 'fun', amountCents: 9000, split: 'none', otherShareCents: 0 }),
      expense({ category: 'travel', amountCents: 50000, spentOn: '2026-11-30' }),
    ]
    expect(categoryTotals(list, '2026-12')).toEqual([
      { key: 'groceries', total: 10000 },
      { key: 'fun', total: 9000 },
    ])
    expect(categoryTotals(list, '2026-12', ME)).toEqual([
      { key: 'fun', total: 9000 },
      { key: 'groceries', total: 5000 },
    ])
  })
})
