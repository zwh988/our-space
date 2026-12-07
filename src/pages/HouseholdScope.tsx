import { Outlet } from 'react-router-dom'
import { RenovationProvider } from '../state/Renovation'
import { ExpensesProvider } from '../state/Expenses'
import { BudgetsProvider } from '../state/Budgets'

/** Household routes: renovation, expenses and budgets data load only once you're in this part of the app. */
export function HouseholdScope() {
  return (
    <RenovationProvider>
      <ExpensesProvider>
        <BudgetsProvider>
          <Outlet />
        </BudgetsProvider>
      </ExpensesProvider>
    </RenovationProvider>
  )
}
