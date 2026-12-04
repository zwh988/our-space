import { useCallback, useEffect, useRef, useState } from 'react'
import { backend } from '../data/backend'
import type { PhotoBucket, Tier } from '../lib/types'
import { errorMessage } from '../lib/format'
import { useOnline } from './useOnline'
import { useToast } from './Toasts'

export type WriteResult<T> = { ok: true; value: T } | { ok: false }

/**
 * One household module's data (food places, date ideas…): shown from a localStorage cache at once,
 * refreshed when online / visible / the partner changes something, and written only while online.
 */
export function useHouseholdData<T>(opts: {
  hid: string | null
  cachePrefix: string
  empty: T
  load(hid: string): Promise<T>
  subscribe(hid: string, onChange: () => void): () => void
}) {
  const { hid, cachePrefix, empty, load, subscribe } = opts
  const online = useOnline()
  const toast = useToast()
  const [data, setData] = useState<T>(empty)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const inflight = useRef(0)
  const cacheKey = hid ? `${cachePrefix}${hid}` : null

  useEffect(() => {
    if (!cacheKey) return
    try {
      const raw = localStorage.getItem(cacheKey)
      if (raw) {
        setData(JSON.parse(raw) as T)
        setLoaded(true)
      }
    } catch {
      /* ignore broken cache */
    }
  }, [cacheKey])

  const refresh = useCallback(async () => {
    if (!hid || !cacheKey) return
    const ticket = ++inflight.current
    try {
      const fresh = await load(hid)
      if (ticket !== inflight.current) return
      setData(fresh)
      setLoaded(true)
      setLoadError(null)
      try {
        localStorage.setItem(cacheKey, JSON.stringify(fresh))
      } catch {
        /* cache is a convenience */
      }
    } catch (e) {
      if (ticket !== inflight.current) return
      setLoadError(errorMessage(e))
    }
    // `load` is a stable backend method
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hid, cacheKey])

  useEffect(() => {
    if (online) void refresh()
  }, [online, refresh])

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  useEffect(() => {
    if (!hid) return
    let t: ReturnType<typeof setTimeout> | undefined
    const off = subscribe(hid, () => {
      clearTimeout(t)
      t = setTimeout(() => void refresh(), 250)
    })
    return () => {
      clearTimeout(t)
      off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hid, refresh])

  const write = useCallback(
    async <R>(fn: () => Promise<R>, success?: string): Promise<WriteResult<R>> => {
      if (!navigator.onLine) {
        toast.error('You’re offline. Changes need a connection — try again once you’re back online.')
        return { ok: false }
      }
      if (!hid) return { ok: false }
      try {
        const value = await fn()
        await refresh()
        if (success) toast.ok(success)
        return { ok: true, value }
      } catch (e) {
        toast.error(errorMessage(e))
        void refresh()
        return { ok: false }
      }
    },
    [hid, refresh, toast],
  )

  return { data, loaded, online, loadError, refresh, write }
}

/**
 * Saves my rating with photos: uploads the new photos first (removing them again if the save fails),
 * then deletes any stored photo I dropped.
 */
export async function savePhotoRating(opts: {
  bucket: PhotoBucket
  hid: string
  before: string[]
  keep: string[]
  fresh: Blob[]
  save(photos: string[]): Promise<void>
}): Promise<void> {
  const { bucket, hid, before, keep, fresh, save } = opts
  const uploaded: string[] = []
  try {
    for (const blob of fresh) uploaded.push(await backend.uploadPhoto(bucket, hid, blob))
    await save([...keep, ...uploaded])
  } catch (e) {
    await backend.deletePhotos(bucket, uploaded).catch(() => undefined) // don't leave orphans behind
    throw e
  }
  const dropped = before.filter((p) => !keep.includes(p))
  await backend.deletePhotos(bucket, dropped).catch(() => undefined)
}

/** What a rating form needs to save or clear "my" rating. */
export interface PhotoRatingActions {
  save(tier: Tier, review: string | null, keepPhotos: string[], newPhotos: Blob[]): Promise<boolean>
  clear(): Promise<boolean>
}
