import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { backend } from '../data/backend'
import type { Member, Membership, SessionUser } from '../lib/types'
import { errorMessage } from '../lib/format'

interface SessionState {
  ready: boolean
  user: SessionUser | null
  membership: Membership | null
  membershipError: string | null
  me: Member | null
  partner: Member | null
  memberById(id: string | null | undefined): Member | null
  refreshMembership(): Promise<void>
  signOut(): Promise<void>
}

const Ctx = createContext<SessionState | null>(null)
const CACHE = 'our-space-membership'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<SessionUser | null>(null)
  const [membership, setMembership] = useState<Membership | null>(null)
  const [membershipError, setMembershipError] = useState<string | null>(null)

  const loadMembership = useCallback(async (u: SessionUser | null) => {
    if (!u) {
      setMembership(null)
      return
    }
    try {
      const m = await backend.getMembership()
      setMembership(m)
      setMembershipError(null)
      localStorage.setItem(CACHE, JSON.stringify({ userId: u.id, m }))
    } catch (e) {
      // Offline: fall back to the last known household so saved movies stay reachable.
      const cached = readCache(u.id)
      setMembership(cached)
      setMembershipError(cached ? null : errorMessage(e))
    }
  }, [])

  useEffect(() => {
    let alive = true
    backend.getUser().then(async (u) => {
      if (!alive) return
      setUser(u)
      await loadMembership(u)
      if (alive) setReady(true)
    })
    const off = backend.onAuthChange((u) => {
      setUser((prev) => {
        if (prev?.id !== u?.id) {
          setReady(false)
          void loadMembership(u).then(() => setReady(true))
        }
        return u
      })
    })
    return () => {
      alive = false
      off()
    }
  }, [loadMembership])

  const members = membership?.members ?? []
  const me = members.find((m) => m.userId === user?.id) ?? null
  const partner = members.find((m) => m.userId !== user?.id) ?? null

  const value: SessionState = {
    ready,
    user,
    membership,
    membershipError,
    me,
    partner,
    memberById: (id) => members.find((m) => m.userId === id) ?? null,
    refreshMembership: () => loadMembership(user),
    signOut: async () => {
      localStorage.removeItem(CACHE)
      await backend.signOut()
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function readCache(userId: string): Membership | null {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE) || 'null')
    return raw && raw.userId === userId ? (raw.m as Membership) : null
  } catch {
    return null
  }
}

export function useSession(): SessionState {
  const c = useContext(Ctx)
  if (!c) throw new Error('SessionProvider missing')
  return c
}
