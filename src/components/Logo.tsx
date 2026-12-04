/** App mark: a little house with a heart window, plus the wordmark. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="logo-mark">
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#3f3e45" />
      <path d="M14 30 32 15l18 15v19a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3Z" fill="#f5f4f1" stroke="#2a2a2e" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M10 32 32 13l22 19" fill="none" stroke="#c9908f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 44s-7-4.2-7-9a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 4.8-7 9-7 9Z" fill="#c9908f" stroke="#2a2a2e" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="44" y="8" width="4" height="4" fill="#d6b874" />
      <rect x="50" y="14" width="3" height="3" fill="#d6b874" />
    </svg>
  )
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-word">
        Our <span>Space</span>
      </span>
    </span>
  )
}
