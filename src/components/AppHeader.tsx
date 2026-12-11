import type { Profile, RunResult } from '../types'
import { levelInfo, streakFrom } from '../lib/metrics'
import { Icon, Logo } from './Icons'

interface Props {
  profile: Profile
  runs: RunResult[]
  onToggleSound: () => void
  onChangePilot: () => void
  onHome?: () => void
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

export function AppHeader({ profile, runs, onToggleSound, onChangePilot, onHome }: Props) {
  const level = levelInfo(profile.xp)
  const streak = streakFrom(runs)

  return (
    <header className="app-header">
      <div className="brand-row">
        <button
          className="brand-btn"
          onClick={onHome}
          type="button"
          aria-label="Type Velocity home"
          disabled={!onHome}
        >
          <Logo size={34} />
          <span className="brand-name">
            TYPE <em>VELOCITY</em>
          </span>
        </button>
      </div>

      <div className="header-actions">
        {streak > 0 && (
          <span className="streak-chip" title={`${streak} day practice streak`}>
            <Icon name="flame" size={14} />
            {streak}d
          </span>
        )}
        <button
          className="icon-btn"
          onClick={onToggleSound}
          type="button"
          aria-label={profile.sound ? 'Mute sound' : 'Enable sound'}
          title={profile.sound ? 'Sound on' : 'Sound off'}
        >
          <Icon name={profile.sound ? 'sound' : 'mute'} size={18} />
        </button>
        <div className="pilot-chip" title={`Level ${level.level} · ${level.title}`}>
          <span className="pilot-avatar">{initials(profile.name)}</span>
          <span className="pilot-meta">
            <b>{profile.name}</b>
            <i>
              LVL {level.level} · {level.title}
            </i>
          </span>
        </div>
        <button
          className="icon-btn"
          onClick={onChangePilot}
          type="button"
          aria-label="Change pilot"
          title="Change pilot"
        >
          <Icon name="user" size={18} />
        </button>
      </div>
    </header>
  )
}
