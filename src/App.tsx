import { lazy } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from './state/Session'
import { CollectionProvider } from './state/Collection'
import { FoodProvider } from './state/Food'
import { DatesProvider } from './state/Dates'
import { TasksProvider } from './state/Tasks'
import { CalendarProvider } from './state/Calendar'
import { ToastProvider } from './state/Toasts'
import { AppShell } from './components/AppShell'
import { Loading } from './components/Illustrations'
import { SignIn } from './pages/SignIn'
import { Onboarding } from './pages/Onboarding'
import { Home } from './pages/Home'
import { SectionPage } from './pages/SectionPage'
import { Moved } from './components/Moved'

// Each section loads when first opened, so the first screen only downloads Home and the shell.
// AppShell wraps its <Outlet /> in <Suspense>, so the navigation stays put while a section loads.
const MoviesLayout = lazy(() => import('./pages/MoviesLayout').then((m) => ({ default: m.MoviesLayout })))
const Discover = lazy(() => import('./pages/Discover').then((m) => ({ default: m.Discover })))
const Watchlist = lazy(() => import('./pages/Watchlist').then((m) => ({ default: m.Watchlist })))
const Watched = lazy(() => import('./pages/Watched').then((m) => ({ default: m.Watched })))
const FoodLayout = lazy(() => import('./pages/Food').then((m) => ({ default: m.FoodLayout })))
const FoodList = lazy(() => import('./pages/Food').then((m) => ({ default: m.FoodList })))
const DatesLayout = lazy(() => import('./pages/Dates').then((m) => ({ default: m.DatesLayout })))
const DateList = lazy(() => import('./pages/Dates').then((m) => ({ default: m.DateList })))
const TasksLayout = lazy(() => import('./pages/Tasks').then((m) => ({ default: m.TasksLayout })))
const TaskList = lazy(() => import('./pages/Tasks').then((m) => ({ default: m.TaskList })))
const CalendarPage = lazy(() => import('./pages/Calendar').then((m) => ({ default: m.CalendarPage })))
const HouseholdScope = lazy(() => import('./pages/HouseholdScope').then((m) => ({ default: m.HouseholdScope })))
const RenovationPage = lazy(() => import('./pages/Renovation').then((m) => ({ default: m.RenovationPage })))
const ExpensesPage = lazy(() => import('./pages/Expenses').then((m) => ({ default: m.ExpensesPage })))
const BudgetsPage = lazy(() => import('./pages/Budgets').then((m) => ({ default: m.BudgetsPage })))
const MemoriesScope = lazy(() => import('./pages/Memories').then((m) => ({ default: m.MemoriesScope })))
const MemoriesPage = lazy(() => import('./pages/Memories').then((m) => ({ default: m.MemoriesPage })))
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })))

function Gate() {
  const { ready, user, membership, membershipError } = useSession()
  if (!ready) {
    return (
      <div className="splash">
        <Loading label="Opening Our Space" />
      </div>
    )
  }
  if (!user) return <SignIn />
  if (!membership) return <Onboarding error={membershipError} />
  return (
    // Keyed by household so each provider reads its offline cache once per household.
    <CollectionProvider key={membership.household.id}>
      <FoodProvider>
        <DatesProvider>
        <TasksProvider>
        <CalendarProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Home />} />
            {['movies', 'series'].map((path) => (
              <Route key={path} path={path} element={<MoviesLayout />}>
                <Route index element={<Navigate to="watchlist" replace />} />
                <Route path="discover" element={<Discover />} />
                <Route path="watchlist" element={<Watchlist />} />
                <Route path="watched" element={<Watched />} />
              </Route>
            ))}
            <Route element={<MemoriesScope />}>
              <Route path="together" element={<SectionPage section="together" />} />
              <Route path="together/memories" element={<MemoriesPage />} />
            </Route>
            <Route path="together/calendar" element={<CalendarPage />} />
            <Route path="together/food" element={<FoodLayout />}>
              <Route index element={<Navigate to="to-try" replace />} />
              <Route path="to-try" element={<FoodList key="to-try" tab="to-try" />} />
              <Route path="visited" element={<FoodList key="visited" tab="visited" />} />
            </Route>
            <Route path="together/dates" element={<DatesLayout />}>
              <Route index element={<Navigate to="jar" replace />} />
              <Route path="jar" element={<DateList key="jar" tab="jar" />} />
              <Route path="done" element={<DateList key="done" tab="done" />} />
            </Route>
            {/* Tasks sit under Household but don't need its renovation/expenses/budgets data. */}
            <Route path="household/tasks" element={<TasksLayout />}>
              <Route index element={<Navigate to="open" replace />} />
              <Route path="open" element={<TaskList key="open" tab="open" />} />
              <Route path="done" element={<TaskList key="done" tab="done" />} />
            </Route>
            {/* Old Explore/Plans addresses (bookmarks, notification links) go to their new place. */}
            <Route path="explore/*" element={<Moved />} />
            <Route path="plans/*" element={<Moved />} />
            {/* Renovation, expenses and budgets data load only in this part of the app, so they add nothing to the first load. */}
            <Route element={<HouseholdScope />}>
              <Route path="household" element={<SectionPage section="household" />} />
              <Route path="household/renovation" element={<RenovationPage />} />
              <Route path="household/expenses" element={<ExpensesPage />} />
              <Route path="household/budgets" element={<BudgetsPage />} />
            </Route>
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        </CalendarProvider>
        </TasksProvider>
        </DatesProvider>
      </FoodProvider>
    </CollectionProvider>
  )
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <SessionProvider>
          <Gate />
        </SessionProvider>
      </ToastProvider>
    </HashRouter>
  )
}
