import { useState, type FormEvent } from 'react'
import { backend } from '../data/backend'
import { errorMessage } from '../lib/format'
import { displayLogin } from '../lib/login'
import { useSession } from '../state/Session'
import { Logo } from '../components/Logo'
import { AvatarPicker } from '../components/AvatarPicker'
import { Tape } from '../components/Decor'

/** First sign-in: create the household, or join your partner's with their invite code. */
export function Onboarding({ error: loadError }: { error: string | null }) {
  const { refreshMembership, signOut, user } = useSession()
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('')
  const [household, setHousehold] = useState('Our Space')
  const [code, setCode] = useState('')
  const [avatar, setAvatar] = useState('cat')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loadError) {
    return (
      <div className="auth-page">
        <div className="auth-card paper">
          <Logo size={40} />
          <h2>We couldn’t reach your household</h2>
          <p className="muted">{loadError}</p>
          <button className="btn primary" onClick={() => void refreshMembership()}>
            Try again
          </button>
        </div>
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (mode === 'create') await backend.createHousehold(household.trim(), name.trim(), avatar)
      else await backend.joinHousehold(code.trim(), name.trim(), avatar)
      await refreshMembership()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card paper onboarding" onSubmit={submit}>
        <Tape className="auth-tape" variant="mint" />
        <Logo size={40} />
        <h2>Welcome! Let’s set up your space.</h2>
        <p className="muted small">Signed in as {displayLogin(user?.email)}</p>
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'create'} className={mode === 'create' ? 'on' : ''} onClick={() => setMode('create')}>
            Start a new space
          </button>
          <button type="button" role="tab" aria-selected={mode === 'join'} className={mode === 'join' ? 'on' : ''} onClick={() => setMode('join')}>
            Join my partner
          </button>
        </div>
        <label className="field">
          <span>Your name</span>
          <input required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
        </label>
        {mode === 'create' ? (
          <label className="field">
            <span>Name of your space</span>
            <input required maxLength={60} value={household} onChange={(e) => setHousehold(e.target.value)} />
          </label>
        ) : (
          <label className="field">
            <span>Invite code (from your partner’s Settings)</span>
            <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" className="code-input" />
          </label>
        )}
        <fieldset className="field">
          <legend>Pick your avatar</legend>
          <AvatarPicker value={avatar} onChange={setAvatar} />
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn primary block" disabled={busy}>
          {busy ? 'One moment…' : mode === 'create' ? 'Create our space' : 'Join'}
        </button>
        <button type="button" className="btn ghost block" onClick={() => void signOut()}>
          Sign out
        </button>
      </form>
    </div>
  )
}
