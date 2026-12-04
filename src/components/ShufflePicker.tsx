import { useEffect, useRef, useState } from 'react'
import { Dices } from 'lucide-react'
import { Dialog } from './Dialog'
import { DiceArt } from './Illustrations'
import { Sparkle } from './Decor'

export interface ShuffleItem {
  id: string
  title: string
  sub?: string
}

/** Shuffles through the given items and lands on one (food places, date ideas…). */
export function ShufflePicker({
  open,
  onClose,
  items,
  onChoose,
  title,
  scopeNote,
  chooseLabel,
  emptyText,
}: {
  open: boolean
  onClose(): void
  items: ShuffleItem[]
  onChoose(id: string): void
  title: string
  scopeNote: string
  chooseLabel: string
  emptyText: string
}) {
  const [current, setCurrent] = useState<ShuffleItem | null>(null)
  const [spinning, setSpinning] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const last = useRef<string | null>(null)

  const spin = () => {
    if (items.length === 0) return
    clearTimeout(timer.current)
    const pool = items.length > 1 ? items.filter((p) => p.id !== last.current) : items
    const final = pool[Math.floor(Math.random() * pool.length)]
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || items.length === 1) {
      setCurrent(final)
      last.current = final.id
      return
    }
    setSpinning(true)
    let step = 0
    const tick = () => {
      step++
      if (step >= 14) {
        setCurrent(final)
        last.current = final.id
        setSpinning(false)
        return
      }
      setCurrent(items[Math.floor(Math.random() * items.length)])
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
    <Dialog open={open} onClose={onClose} title={title} className="dialog-picker">
      {items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-art">
            <DiceArt />
          </div>
          <p>{emptyText}</p>
        </div>
      ) : (
        <div className="picker">
          <p className="picker-scope">{scopeNote}</p>
          <div className={`picker-stage shuffle-picker-stage ${spinning ? 'spinning' : 'landed'}`} aria-live="polite">
            {current && (
              <div className="shuffle-picker-card">
                {!spinning && <Sparkle className="picker-spark a" size={26} />}
                <strong>{current.title}</strong>
                {current.sub && <span>{current.sub}</span>}
              </div>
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
                  onChoose(current.id)
                }
              }}
            >
              {chooseLabel}
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
