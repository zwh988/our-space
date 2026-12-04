import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from './state/Session'
import { CollectionProvider } from './state/Collection'
import { FoodProvider } from './state/Food'
import { DatesProvider } from './state/Dates'
import { ToastProvider } from './state/Toasts'
import { AppShell } from './components/AppShell'
import { Loading } from './components/Illustrations'
import { SignIn } from './pages/SignIn'
import { Onboarding } from './pages/Onboarding'
import { Home } from './pages/Home'
import { MoviesLayout } from './pages/MoviesLayout'
import { Discover } from './pages/Discover'
import { Watchlist } from './pages/Watchlist'
import { Watched } from './pages/Watched'
import { SectionPage } from './pages/SectionPage'
import { FoodLayout, FoodList } from './pages/Food'
import { DateList, DatesLayout } from './pages/Dates'
import { Settings } from './pages/Settings'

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
    <CollectionProvider>
      <FoodProvider>
        <DatesProvider>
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
            <Route path="explore" element={<SectionPage section="explore" />} />
            <Route path="explore/food" element={<FoodLayout />}>
              <Route index element={<Navigate to="to-try" replace />} />
              <Route path="to-try" element={<FoodList key="to-try" tab="to-try" />} />
              <Route path="visited" element={<FoodList key="visited" tab="visited" />} />
            </Route>
            <Route path="explore/dates" element={<DatesLayout />}>
              <Route index element={<Navigate to="jar" replace />} />
              <Route path="jar" element={<DateList key="jar" tab="jar" />} />
              <Route path="done" element={<DateList key="done" tab="done" />} />
            </Route>
            <Route path="plans" element={<SectionPage section="plans" />} />
            <Route path="household" element={<SectionPage section="household" />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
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
