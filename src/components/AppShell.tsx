import { Suspense } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Compass, Film, Home, House, ListChecks } from 'lucide-react'
import { useSession } from '../state/Session'
import { Logo, LogoMark } from './Logo'
import { PixelAvatar } from './PixelAvatar'
import { OfflineBanner, SyncStatus } from './SyncStatus'
import { DEMO_MODE } from '../lib/config'
import { Loading } from './Illustrations'

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/movies', label: 'Watch', icon: Film, end: false },
  { to: '/explore', label: 'Explore', icon: Compass, end: false },
  { to: '/plans', label: 'Plans', icon: ListChecks, end: false },
  { to: '/household', label: 'Household', icon: House, end: false },
]

/**
 * One navigation element, repositioned by CSS:
 * bottom tab bar (compact) → icon rail (medium) → labelled sidebar (expanded).
 * Nothing remounts when the viewport changes (fold/unfold, rotate).
 */
export function AppShell() {
  const { me, partner } = useSession()
  const loc = useLocation()
  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="topbar-logo" aria-label="Our Space home">
          <Logo size={32} />
        </NavLink>
        <span className="spacer" />
        {DEMO_MODE && <span className="demo-tag">Demo</span>}
        <SyncStatus />
        <NavLink to="/settings" className="avatar-link" aria-label="Profile and settings">
          {me && <PixelAvatar avatar={me.avatar} size={36} title={`${me.displayName} — settings`} />}
        </NavLink>
      </header>

      <nav className="nav" aria-label="Main">
        <div className="nav-brand">
          <span className="nav-brand-full">
            <Logo size={34} />
          </span>
          <span className="nav-brand-mark">
            <LogoMark size={40} />
          </span>
        </div>
        <ul>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                // Movies and Series are two halves of the Watch tab.
                className={({ isActive }) => `nav-item ${isActive || (to === '/movies' && loc.pathname.startsWith('/series')) ? 'active' : ''}`}
              >
                <span className="nav-icon">
                  <Icon size={22} aria-hidden />
                </span>
                <span className="nav-label">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="nav-foot">
          <SyncStatus compact />
          <NavLink to="/settings" className={`nav-people ${loc.pathname === '/settings' ? 'active' : ''}`} aria-label="Profile and settings">
            {me && <PixelAvatar avatar={me.avatar} size={36} title={me.displayName} />}
            {partner && <PixelAvatar avatar={partner.avatar} size={36} title={partner.displayName} />}
            <span className="nav-label">Settings</span>
          </NavLink>
        </div>
      </nav>

      <main className="main" id="main">
        <OfflineBanner />
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
