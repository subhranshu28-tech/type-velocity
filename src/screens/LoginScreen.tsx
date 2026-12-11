import { useState, type FormEvent } from 'react'
import { Icon, Logo } from '../components/Icons'

interface Props {
  initialName: string
  onLaunch: (name: string) => void
}

export function LoginScreen({ initialName, onLaunch }: Props) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = name.replace(/\s+/g, ' ').trim()
    if (clean.length < 2) {
      setError('Call sign needs at least 2 characters.')
      return
    }
    if (clean.length > 18) {
      setError('Keep it under 18 characters, pilot.')
      return
    }
    onLaunch(clean)
  }

  return (
    <div className="screen login-screen">
      <div className="login-orbit orbit-one" aria-hidden="true" />
      <div className="login-orbit orbit-two" aria-hidden="true" />

      <main className="login-card">
        <div className="login-brand">
          <Logo size={64} />
          <span className="eyebrow">Gamified typing protocol</span>
          <h1 className="wordmark">
            TYPE <span>VELOCITY</span>
          </h1>
          <p className="login-tagline">
            Four drills. One keyboard. Sharpen your speed, accuracy and reflexes
            in a quiet corner of deep space.
          </p>
        </div>

        <form className="login-form" onSubmit={submit} noValidate>
          <label htmlFor="pilot-name">Pilot call sign</label>
          <div className={`login-input${error ? ' has-error' : ''}`}>
            <Icon name="user" size={18} />
            <input
              id="pilot-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (error) setError('')
              }}
              placeholder="e.g. Vega"
              maxLength={24}
              autoComplete="off"
              autoFocus={typeof window !== 'undefined' && window.innerWidth > 720}
            />
          </div>
          {error && <p className="form-error">{error}</p>}
          <button className="btn btn-primary btn-launch" type="submit">
            <span>Enter the flight deck</span>
            <Icon name="arrow" size={18} />
          </button>
          <p className="fine-print">
            No account, no tracking. Your call sign and scores stay in this
            browser's local storage.
          </p>
        </form>

        <ul className="login-features">
          {[
            ['⚡', 'WPM + consistency'],
            ['🎯', 'Accuracy scoring'],
            ['🛰️', '4 game modes'],
            ['🏆', 'XP, ranks & badges'],
          ].map(([icon, label]) => (
            <li key={label}>
              <span aria-hidden="true">{icon}</span>
              {label}
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
