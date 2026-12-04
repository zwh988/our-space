import { CloudOff, RefreshCw, Wifi, AlertTriangle } from 'lucide-react'
import { useCollection } from '../state/Collection'
import { relativeDay } from '../lib/format'

/** Small, honest connection indicator: live, syncing, offline (showing saved copy) or problem. */
export function SyncStatus({ compact = false }: { compact?: boolean }) {
  const { sync, online, live, lastSynced, refresh } = useCollection()
  let kind: 'ok' | 'busy' | 'off' | 'warn' = 'ok'
  let text = 'Up to date'
  let detail = live === 'live' ? 'Live updates on' : 'Live updates paused — refreshes when you return'
  if (!online || sync === 'offline') {
    kind = 'off'
    text = 'Offline'
    detail = lastSynced ? `Showing your saved copy from ${relativeDay(lastSynced)}. Changes need a connection.` : 'Changes need a connection.'
  } else if (sync === 'loading' || sync === 'syncing') {
    kind = 'busy'
    text = 'Syncing…'
  } else if (sync === 'error') {
    kind = 'warn'
    text = 'Couldn’t sync'
    detail = 'Tap to try again. Your saved movies are still here.'
  }
  const Icon = kind === 'off' ? CloudOff : kind === 'busy' ? RefreshCw : kind === 'warn' ? AlertTriangle : Wifi
  return (
    <button
      className={`sync sync-${kind} ${compact ? 'sync-compact' : ''}`}
      onClick={() => void refresh()}
      title={`${text}. ${detail}`}
      aria-label={`${text}. ${detail}`}
    >
      <Icon size={16} className={kind === 'busy' ? 'spin' : ''} aria-hidden />
      <span className="sync-text">{text}</span>
    </button>
  )
}

export function OfflineBanner() {
  const { online, lastSynced } = useCollection()
  if (online) return null
  return (
    <div className="offline-banner" role="status">
      <CloudOff size={18} aria-hidden />
      <span>
        You’re offline. Showing what was saved {lastSynced ? relativeDay(lastSynced) : 'earlier'}; adding, rating and removing will work again once you reconnect.
      </span>
    </div>
  )
}
