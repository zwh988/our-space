import { Navigate, useLocation } from 'react-router-dom'

/** Maps an old Explore/Plans address to where it lives now (Together, or Household for tasks). */
export function movedPath(pathname: string): string {
  if (pathname.startsWith('/plans/tasks')) return pathname.replace('/plans/tasks', '/household/tasks')
  if (pathname.startsWith('/plans')) return pathname.replace('/plans', '/together')
  if (pathname.startsWith('/explore')) return pathname.replace('/explore', '/together')
  return '/'
}

export function Moved() {
  const loc = useLocation()
  return <Navigate to={movedPath(loc.pathname) + loc.search} replace />
}
