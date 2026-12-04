import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, CircleAlert, X } from 'lucide-react'

/** An optional button in a toast, such as Undo. */
export interface ToastAction {
  label: string
  run(): void
}

interface Toast {
  id: number
  kind: 'ok' | 'error'
  text: string
  action?: ToastAction
}

interface ToastApi {
  ok(text: string, action?: ToastAction): void
  error(text: string): void
}

const Ctx = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const push = useCallback((kind: Toast['kind'], text: string, action?: ToastAction) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, kind, text, action }])
    // A toast with a button stays longer, so there's time to press it.
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' || action ? 6000 : 3000)
  }, [])
  const api = useMemo(() => ({ ok: (t: string, a?: ToastAction) => push('ok', t, a), error: (t: string) => push('error', t) }), [push])
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            {t.kind === 'ok' ? <CheckCircle2 size={20} aria-hidden /> : <CircleAlert size={20} aria-hidden />}
            <span>{t.text}</span>
            {t.action && (
              <button
                className="toast-action"
                onClick={() => {
                  setToasts((x) => x.filter((y) => y.id !== t.id))
                  t.action!.run()
                }}
              >
                {t.action.label}
              </button>
            )}
            <button className="icon-btn small" aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): ToastApi {
  const c = useContext(Ctx)
  if (!c) throw new Error('ToastProvider missing')
  return c
}
