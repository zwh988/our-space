import { useState, type FormEvent } from 'react'
import { backend } from '../data/backend'
import { DEMO_USERS } from '../data/demoBackend'
import { DEMO_MODE } from '../lib/config'
import { errorMessage } from '../lib/format'
import { Logo } from '../components/Logo'
import { PixelAvatar } from '../components/PixelAvatar'
import { Heart, PixelStar, Sparkle, Tape } from '../components/Decor'

export function SignIn() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await backend.signIn(username.trim(), password)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card paper">
        <Tape className="auth-tape" />
        <Sparkle className="auth-deco d1" size={26} />
        <Heart className="auth-deco d2" size={22} />
        <PixelStar className="auth-deco d3" size={18} color="var(--mint)" />
        <Logo size={48} />
        <p className="auth-lead">A little space for the two of you.</p>

        {DEMO_MODE ? (
          <div className="demo-signin">
            <p className="muted">
              Demo mode — no backend is configured, so everything is stored in this browser only. Pick who you are (open a second tab as the other person to see shared updates):
            </p>
            <div className="demo-people">
              {DEMO_USERS.map((u, i) => (
                <button key={u.id} className="demo-person" onClick={() => void backend.signIn(u.id, '')}>
                  <PixelAvatar avatar={i === 0 ? 'cat' : 'frog'} size={56} />
                  <span>Continue as {i === 0 ? 'Alex' : 'Sam'}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="auth-form">
            <label className="field">
              <span>Username</span>
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary block" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            <p className="muted small">This space is private. Accounts are created by the household owner.</p>
          </form>
        )}
      </div>
    </div>
  )
}
