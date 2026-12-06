import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { Expense, ExpenseData, ExpenseInput, Settlement, SettlementInput } from '../lib/types'
import { balanceFor } from '../lib/expenses'
import { compressPhoto } from '../lib/photos'
import { useSession } from './Session'
import { useHouseholdData } from './householdData'

export const RECEIPT_BUCKET = 'receipt-photos' as const

/** A receipt photo: keep the stored one, replace it with a new file, or remove it. */
export type ReceiptChange = { kind: 'keep' } | { kind: 'new'; file: Blob } | { kind: 'remove' }

interface ExpensesState {
  data: ExpenseData
  loaded: boolean
  online: boolean
  loadError: string | null
  refresh(): Promise<void>

  expense(id: string): Expense | undefined
  /** From my side: positive = my partner owes me. */
  balance: number

  addExpense(input: ExpenseInput, receipt: ReceiptChange): Promise<boolean>
  updateExpense(expense: Expense, input: ExpenseInput, receipt: ReceiptChange): Promise<boolean>
  deleteExpense(expense: Expense): Promise<boolean>
  settleUp(input: SettlementInput): Promise<boolean>
  deleteSettlement(s: Settlement): Promise<boolean>
}

const EMPTY: ExpenseData = { expenses: [], settlements: [] }
const Ctx = createContext<ExpensesState | null>(null)

export function ExpensesProvider({ children }: { children: ReactNode }) {
  const { membership, user } = useSession()
  const hid = membership?.household.id ?? null
  const { data, loaded, online, loadError, refresh, write } = useHouseholdData<ExpenseData>({
    hid,
    cachePrefix: 'our-space-expenses-',
    empty: EMPTY,
    load: backend.loadExpenses,
    subscribe: backend.subscribeExpenses,
  })

  const index = useMemo(() => ({ byId: new Map(data.expenses.map((e) => [e.id, e])), balance: user ? balanceFor(data, user.id) : 0 }), [data, user])
  const ok = (r: { ok: boolean }) => r.ok
  const dropReceipt = (path: string | null) => (path ? backend.deletePhotos(RECEIPT_BUCKET, [path]).catch(() => undefined) : Promise.resolve())
  const storeReceipt = async (change: ReceiptChange, current: string | null) => {
    if (change.kind === 'keep') return current
    if (change.kind === 'remove') return null
    return backend.uploadPhoto(RECEIPT_BUCKET, hid!, await compressPhoto(change.file))
  }

  const value: ExpensesState = {
    data,
    loaded,
    online,
    loadError,
    refresh,
    expense: (id) => index.byId.get(id),
    balance: index.balance,

    addExpense: async (input, receipt) =>
      ok(
        await write(async () => {
          const path = await storeReceipt(receipt, null)
          try {
            await backend.addExpense(hid!, { ...input, receipt: path })
          } catch (e) {
            await dropReceipt(path)
            throw e
          }
        }, `Added “${input.description}”`),
      ),
    updateExpense: async (expense, input, receipt) =>
      ok(
        await write(async () => {
          const path = await storeReceipt(receipt, expense.receipt)
          try {
            await backend.updateExpense(expense.id, { ...input, receipt: path })
          } catch (e) {
            if (path !== expense.receipt) await dropReceipt(path)
            throw e
          }
          if (expense.receipt && path !== expense.receipt) await dropReceipt(expense.receipt)
        }, 'Expense updated'),
      ),
    deleteExpense: async (expense) =>
      ok(
        await write(async () => {
          await backend.deleteExpense(expense.id)
          await dropReceipt(expense.receipt)
        }, `Removed “${expense.description}”`),
      ),
    settleUp: async (input) => ok(await write(() => backend.addSettlement(hid!, input), 'Settle-up recorded')),
    deleteSettlement: async (s) => ok(await write(() => backend.deleteSettlement(s.id), 'Settle-up removed')),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useExpenses(): ExpensesState {
  const c = useContext(Ctx)
  if (!c) throw new Error('ExpensesProvider missing')
  return c
}
