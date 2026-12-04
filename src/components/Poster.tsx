import { useState } from 'react'
import { Clapperboard } from 'lucide-react'
import { posterUrl } from '../lib/tmdb'

const FALLBACK = ['#6f6d78', '#a07f7e', '#6f8c7e', '#a68f5e', '#6f8499', '#9a7b67']

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** TMDB poster, or an illustrated stand-in when there is no image (or it fails / we're offline). */
export function Poster({ path, title, year, size = 'w342' }: { path?: string | null; title: string; year?: number | null; size?: 'w185' | 'w342' | 'w500' }) {
  const [failed, setFailed] = useState(false)
  const url = posterUrl(path, size)
  if (url && !failed) {
    return <img className="poster" src={url} alt={`Poster: ${title}`} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  }
  const c = FALLBACK[hash(title) % FALLBACK.length]
  return (
    <div className="poster poster-fallback" style={{ background: c }} role="img" aria-label={`Poster: ${title}`}>
      <Clapperboard size={28} aria-hidden />
      <span className="poster-fallback-title">{title}</span>
      {year ? <span className="poster-fallback-year">{year}</span> : null}
    </div>
  )
}
