import type { LucideIcon } from 'lucide-react'

export interface ModuleInfo {
  key: string
  name: string
  icon: LucideIcon
  color: string
  blurb: string
  plans: string[]
}

/** Card for a planned, not-yet-built module. Deliberately not interactive. */
export function PlaceholderCard({ m }: { m: ModuleInfo }) {
  const Icon = m.icon
  return (
    <article className="placeholder-card" aria-label={`${m.name} — planned, not available yet`}>
      <div className="placeholder-icon" style={{ background: m.color }}>
        <Icon size={26} aria-hidden />
      </div>
      <div className="placeholder-text">
        <div className="placeholder-title">
          <h3>{m.name}</h3>
          <span className="stamp">Coming later</span>
        </div>
        <p>{m.blurb}</p>
        <ul>
          {m.plans.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </div>
    </article>
  )
}
