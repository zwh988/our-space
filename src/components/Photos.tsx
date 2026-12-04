import { useEffect, useState } from 'react'
import { backend } from '../data/backend'
import type { PhotoBucket } from '../lib/types'
import { Dialog } from './Dialog'

/** Resolves a stored photo to a URL the browser can show. */
export function useStoredPhoto(bucket: PhotoBucket, path: string | null | undefined): string | null {
  const key = path ? `${bucket}/${path}` : null
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null)
  useEffect(() => {
    let alive = true
    if (path) backend.photoUrl(bucket, path).then((url) => alive && setLoaded({ key: `${bucket}/${path}`, url }), () => undefined)
    return () => {
      alive = false
    }
  }, [bucket, path])
  return loaded && loaded.key === key ? loaded.url : null
}

export function StoredPhoto({
  bucket,
  path,
  alt,
  className = '',
  onClick,
}: {
  bucket: PhotoBucket
  path: string; alt: string; className?: string; onClick?(url: string): void }) {
  const url = useStoredPhoto(bucket, path)
  const img = url ? <img src={url} alt={alt} loading="lazy" /> : <span className="photo-pending" aria-label="Loading photo" />
  return onClick ? (
    <button type="button" className={`photo-tile ${className}`} onClick={() => url && onClick(url)} aria-label={`Open photo: ${alt}`}>
      {img}
    </button>
  ) : (
    <span className={`photo-tile ${className}`}>{img}</span>
  )
}

export function PhotoViewer({ url, caption, onClose }: { url: string | null; caption?: React.ReactNode; onClose(): void }) {
  return (
    <Dialog open={!!url} onClose={onClose} title="Photo" className="dialog-photo">
      {url && (
        <figure className="photo-viewer">
          <img src={url} alt="" />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      )}
    </Dialog>
  )
}
