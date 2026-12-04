import { useEffect, useRef, useState } from 'react'
import { Dices } from 'lucide-react'
import type { Movie } from '../lib/types'
import { seasonsLabel, yearsLabel } from '../lib/media'
import { formatRuntime } from '../lib/format'
import { Dialog } from './Dialog'
import { Poster } from './Poster'
import { DiceArt } from './Illustrations'
import { Sparkle } from './Decor'

/** Shuffles through the given movies and lands on one. */
export function RandomPicker({ open, onClose, movies, onOpenMovie, scopeNote }: {
  open: boolean
  onClose(): void
  movies: Movie[]
  onOpenMovie(tmdbId: number): void
  scopeNote?: string
}) {
  const [current, setCurrent] = useState<Movie | null>(null)
  const [spinning, setSpinning] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const last = useRef<string | null>(null)

  const spin = () => {
    if (movies.length === 0) return
    clearTimeout(timer.current)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pool = movies.length > 1 ? movies.filter((m) => m.id !== last.current) : movies
    const final = pool[Math.floor(Math.random() * pool.length)]
    if (reduce || movies.length === 1) {
      setCurrent(final)
      last.current = final.id
      return
    }
    setSpinning(true)
    let step = 0
    const steps = 14
    const tick = () => {
      step++
      if (step >= steps) {
        setCurrent(final)
        last.current = final.id
        setSpinning(false)
        return
      }
      setCurrent(movies[Math.floor(Math.random() * movies.length)])
      timer.current = setTimeout(tick, 50 + step * 12)
    }
    tick()
  }

  useEffect(() => {
    // Opening the picker starts the shuffle animation (timers); `spin` reads the current list.
    if (open) spin()
    return () => {
      clearTimeout(timer.current)
      setSpinning(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run only when the picker opens or closes, not when the list changes
  }, [open])

  return (
    <Dialog open={open} onClose={onClose} title="What should we watch?" className="dialog-picker">
      {movies.length === 0 ? (
        <div className="empty-state">
          <div className="empty-art">
            <DiceArt />
          </div>
          <p>Nothing to pick from — add something to the watchlist or loosen the filters.</p>
        </div>
      ) : (
        <div className="picker">
          {scopeNote && <p className="picker-scope">{scopeNote}</p>}
          <div className={`picker-stage ${spinning ? 'spinning' : 'landed'}`} aria-live="polite">
            {current && (
              <>
                <div className="picker-poster">
                  <Poster path={current.posterPath} title={current.title} year={current.releaseYear} size="w342" />
                  {!spinning && <Sparkle className="picker-spark a" size={26} />}
                  {!spinning && <Sparkle className="picker-spark b" size={18} variant="pink" />}
                </div>
                <div className="picker-info">
                  <strong>{spinning ? '…' : current.title}</strong>
                  {!spinning && <span>{[yearsLabel(current), current.kind === 'tv' ? seasonsLabel(current) : formatRuntime(current.runtime), current.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</span>}
                </div>
              </>
            )}
          </div>
          <div className="row-center">
            <button className="btn" onClick={spin} disabled={spinning}>
              <Dices size={18} aria-hidden /> Pick again
            </button>
            <button
              className="btn primary"
              disabled={spinning || !current}
              onClick={() => {
                if (current) {
                  onClose()
                  onOpenMovie(current.tmdbId)
                }
              }}
            >
              Let’s watch this
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
