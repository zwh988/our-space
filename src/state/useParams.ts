import { useCallback } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import type { MediaKind } from '../lib/types'
import { kindFromPath } from '../lib/media'

/**
 * View state (open movie, search text, filters) lives in the URL query, so it survives
 * folding/unfolding, rotation, reloads and the browser back button.
 */
export function useQueryState(key: string, fallback = ''): [string, (v: string) => void] {
  const [params, setParams] = useSearchParams()
  const value = params.get(key) ?? fallback
  const set = useCallback(
    (v: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (!v || v === fallback) next.delete(key)
          else next.set(key, v)
          return next
        },
        { replace: true },
      )
    },
    [key, fallback, setParams],
  )
  return [value, set]
}

/** Open / close the movie detail panel (keeps the rest of the URL). Opening pushes history so Back closes it. */
export function useMovieDetail(): { tmdbId: number | null; open(id: number): void; close(): void } {
  const [params, setParams] = useSearchParams()
  const raw = params.get('m')
  const tmdbId = raw && /^\d+$/.test(raw) ? Number(raw) : null
  const open = useCallback(
    (id: number) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set('m', String(id))
        return next
      }),
    [setParams],
  )
  const close = useCallback(
    () =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('m')
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  return { tmdbId, open, close }
}

/** Which half of the Watch tab is showing: /movies/… or /series/…. */
export function useKind(): MediaKind {
  const { pathname } = useLocation()
  return kindFromPath(pathname.split('/')[1])
}

/** Open / close a detail panel keyed by an id in the query (`?p=` place, `?d=` date idea). Opening pushes history so Back closes it. */
export function useDetailParam(key: string): { id: string | null; open(id: string): void; close(): void } {
  const [params, setParams] = useSearchParams()
  const id = params.get(key) || null
  const open = useCallback(
    (v: string) =>
      setParams((prev) => {
        const next = new URLSearchParams(prev)
        next.set(key, v)
        return next
      }),
    [key, setParams],
  )
  const close = useCallback(
    () =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete(key)
          return next
        },
        { replace: true },
      ),
    [key, setParams],
  )
  return { id, open, close }
}

/** The food place detail panel (`?p=<place id>`). */
export function usePlaceDetail(): { placeId: string | null; open(id: string): void; close(): void } {
  const { id, open, close } = useDetailParam('p')
  return { placeId: id, open, close }
}

/** The date idea detail panel (`?d=<idea id>`). */
export const useIdeaDetail = () => useDetailParam('d')

/** The task detail panel (`?t=<task id>`). */
export const useTaskDetail = () => useDetailParam('t')
