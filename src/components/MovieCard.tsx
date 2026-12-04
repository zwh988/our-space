import { Bookmark, Eye } from 'lucide-react'
import type { Movie, MovieMeta, Rating } from '../lib/types'
import { useCollection } from '../state/Collection'
import { KIND, yearsLabel } from '../lib/media'
import { useSession } from '../state/Session'
import { Poster } from './Poster'
import { TierBadge } from './TierBadge'
import { PixelAvatar } from './PixelAvatar'

/** Poster card used in every grid. The whole card is one button that opens the detail panel. */
export function MovieCard({ meta, onOpen, caption }: { meta: MovieMeta | Movie; onOpen(): void; caption?: string }) {
  const c = useCollection()
  const stored = c.movieByTmdb(meta.tmdbId, meta.kind)
  const onList = stored ? !!c.watchlistEntry(stored.id) : false
  const watched = stored ? c.watchedRecords(stored.id).length : 0
  const ratings = stored ? c.ratings(stored.id) : []
  return (
    <button className="movie-card" onClick={onOpen} aria-label={`${meta.title}${meta.releaseYear ? `, ${yearsLabel(meta)}` : ''}. Open details`}>
      <div className="movie-card-poster">
        <Poster path={meta.posterPath} title={meta.title} year={meta.releaseYear} />
        <div className="movie-card-flags">
          {onList && (
            <span className="flag flag-list" title="On the watchlist">
              <Bookmark size={14} aria-hidden />
            </span>
          )}
          {watched > 0 && (
            <span className="flag flag-watched" title={`${KIND[meta.kind].watched}${watched > 1 ? ` ${watched}×` : ''}`}>
              <Eye size={14} aria-hidden />
              {watched > 1 && <b>{watched}</b>}
            </span>
          )}
        </div>
        {ratings.length > 0 && <RatingStrip ratings={ratings} />}
      </div>
      <span className="movie-card-title">{meta.title}</span>
      <span className="movie-card-sub">{caption ?? yearsLabel(meta) ?? ''}</span>
    </button>
  )
}

function RatingStrip({ ratings }: { ratings: Rating[] }) {
  const { memberById, members } = useSessionMembers()
  const ordered = [...ratings].sort((a, b) => members.indexOf(a.userId) - members.indexOf(b.userId))
  return (
    <div className="rating-strip">
      {ordered.map((r) => {
        const m = memberById(r.userId)
        return (
          <span key={r.id} className="rating-chip">
            <PixelAvatar avatar={m?.avatar ?? 'cat'} size={18} title={m?.displayName} />
            <TierBadge tier={r.tier} size="sm" />
          </span>
        )
      })}
    </div>
  )
}

function useSessionMembers() {
  const s = useSession()
  return { memberById: s.memberById, members: (s.membership?.members ?? []).map((m) => m.userId) }
}
