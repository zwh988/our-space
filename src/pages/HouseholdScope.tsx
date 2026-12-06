import { Outlet } from 'react-router-dom'
import { RenovationProvider } from '../state/Renovation'
import { ExpensesProvider } from '../state/Expenses'

/** Household routes: renovation and expenses data load only once you're in this part of the app. */
export function HouseholdScope() {
  return (
    <RenovationProvider>
      <ExpensesProvider>
        <Outlet />
      </ExpensesProvider>
    </RenovationProvider>
  )
}
