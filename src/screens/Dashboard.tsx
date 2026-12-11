import { useCallback, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { MODES, MODE_GOAL } from '../data/modes'
import { fetchLeaderboard, type ScoreEntry } from '../lib/api'
import { ACHIEVEMENTS } from '../data/achievements'
import { formatDate, levelInfo, streakFrom } from '../lib/metrics'
import type { ModeId, Profile, RunResult } from '../types'
import { AppHeader, initials } from '../components/AppHeader'
import { Icon } from '../components/Icons'
import type { IconName } from '../components/Icons'

interface Props {
  profile: Profile
  runs: RunResult[]
  onPlay: (mode: ModeId) => void
  onToggleSound: () => void
  onChangePilot: () => void
}

const MODE_ICON: Record<ModeId, IconName> = {
  racer: 'car',
  zombie: 'zombie',
  shooter: 'rocket',
  speed: 'runner',
}

export function Dashboard({ profile, runs, onPlay, onToggleSound, onChangePilot }: Props) {
  const level = levelInfo(profile.xp)
  const streak = streakFrom(runs)
  const bestNumbers = Object.values(profile.best).filter(
    (n): n is number => typeof n === 'number',
  )
  const bestWpm = bestNumbers.length ? Math.max(...bestNumbers) : 0
  const avgAcc = runs.length
    ? runs.reduce((sum, r) => sum + r.accuracy, 0) / runs.length
    : 0
  const unlocked = new Set(profile.achievements)
  const recent = runs.slice(0, 5)
  const playedSome = Object.values(profile.plays).some((n) => (n ?? 0) > 0)

  const [board, setBoard] = useState<ScoreEntry[]>([])
  const [boardState, setBoardState] = useState<'loading' | 'online' | 'offline'>(
    'loading',
  )

  const loadBoard = useCallback(() => {
    let alive = true
    setBoardState('loading')
    fetchLeaderboard('all', 6).then((entries) => {
      if (!alive) return
      if (entries) {
        setBoard(entries)
        setBoardState('online')
      } else {
        setBoardState('offline')
      }
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => loadBoard(), [loadBoard])

  return (
    <div className="screen dashboard">
      <AppHeader
        profile={profile}
        runs={runs}
        onToggleSound={onToggleSound}
        onChangePilot={onChangePilot}
      />

      <main className="dash-main">
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />

          <div className="pilot-block">
            <div className="avatar-ring">
              <div className="avatar">{initials(profile.name)}</div>
            </div>
            <div className="pilot-text">
              <span className="eyebrow">Pilot profile</span>
              <h1>{profile.name}</h1>
              <div className="rank-line">
                <Icon name="trophy" size={15} />
                {level.title} <span className="dot-sep">·</span> Level {level.level}
                {streak > 0 && (
                  <>
                    <span className="dot-sep">·</span>
                    <span className="inline-streak">
                      <Icon name="flame" size={14} />
                      {streak} day streak
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="xp-block">
            <div className="xp-top">
              <span>Flight XP</span>
              <span>
                <b>{profile.xp.toLocaleString()}</b> XP
              </span>
            </div>
            <div className="xp-bar" role="progressbar" aria-valuenow={Math.round(level.progress)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${level.progress}%` }} />
            </div>
            <div className="xp-next">
              {level.toNext.toLocaleString()} XP to level {level.level + 1}
            </div>
          </div>

          <div className="hero-stats">
            <div>
              <span>Best speed</span>
              <b>
                {Math.round(bestWpm)}
                <i>wpm</i>
              </b>
            </div>
            <div>
              <span>Avg accuracy</span>
              <b>
                {avgAcc.toFixed(0)}
                <i>%</i>
              </b>
            </div>
            <div>
              <span>Runs flown</span>
              <b>{profile.totalRuns}</b>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">Flight deck</span>
              <h2>Choose your drill</h2>
            </div>
            <span className="section-note">All four modes share one typing engine. The stakes don't.</span>
          </div>

          <div className="mode-grid">
            {MODES.map((mode) => {
              const best = profile.best[mode.id]
              const plays = profile.plays[mode.id] ?? 0
              const startHere = !playedSome && mode.id === 'speed'
              return (
                <button
                  key={mode.id}
                  type="button"
                  className="mode-card"
                  style={
                    {
                      '--m-accent': mode.accent,
                      '--m-accent-2': mode.accent2,
                    } as CSSProperties
                  }
                  onClick={() => onPlay(mode.id)}
                >
                  <div className="mode-top">
                    <span className="mode-icon">
                      <Icon name={MODE_ICON[mode.id]} size={22} />
                    </span>
                    <span className="mode-code">{mode.code}</span>
                    {startHere && <span className="mode-flag">Start here</span>}
                  </div>
                  <h3>{mode.name}</h3>
                  <p>{mode.description}</p>
                  <div className="mode-meta">
                    <span>
                      <Icon name="clock" size={14} />
                      {MODE_GOAL[mode.id]}
                    </span>
                    <span className="diff" aria-label={`Difficulty ${mode.difficulty} of 4`}>
                      {[1, 2, 3, 4].map((d) => (
                        <i key={d} className={d <= mode.difficulty ? 'on' : ''} />
                      ))}
                    </span>
                  </div>
                  <div className="mode-footer">
                    <span className="mode-best">
                      {best ? (
                        <>
                          Personal best <b>{Math.round(best)} wpm</b>
                        </>
                      ) : (
                        <>Not flown yet</>
                      )}
                    </span>
                    <span className="mode-go">
                      {plays > 0 ? `${plays} runs` : 'Launch'}
                      <Icon name="arrow" size={16} />
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <div>
              <span className="eyebrow">Service record</span>
              <h2>Flight log</h2>
            </div>
            <span className="section-note">
              {profile.totalRuns} {profile.totalRuns === 1 ? 'run' : 'runs'} ·{' '}
              {Math.round(profile.totalTimeMs / 60000)} min at the keys
            </span>
          </div>

          <div className="dash-columns">
            <div className="panel log-panel">
              {recent.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-icon">
                    <Icon name="keyboard" size={26} />
                  </span>
                  <h3>No runs logged yet</h3>
                  <p>Launch a drill and your first flight entry lands here.</p>
                  <button className="btn btn-primary btn-sm" onClick={() => onPlay('speed')}>
                    Start Speed Runner
                  </button>
                </div>
              ) : (
                <ul className="run-list">
                  {recent.map((run) => {
                    const mode = MODES.find((m) => m.id === run.mode)
                    return (
                      <li key={run.id} className="run-row">
                        <span
                          className={`run-dot ${run.mode}`}
                          style={{ background: mode?.accent }}
                        />
                        <span className="run-mode">
                          <b>{mode?.name ?? run.mode}</b>
                          <i>{formatDate(run.finishedAt)}</i>
                        </span>
                        <span className="run-stat">
                          <b>{Math.round(run.wpm)}</b>
                          <i>wpm</i>
                        </span>
                        <span className="run-stat">
                          <b>{Math.round(run.accuracy)}%</b>
                          <i>acc</i>
                        </span>
                        <span className="run-score">{run.score.toLocaleString()}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <div className="dash-side">
              <div className="panel badge-panel">
                <div className="badge-head">
                  <div>
                    <span className="eyebrow">Achievements</span>
                    <h3>Badge locker</h3>
                  </div>
                  <span className="badge-count">
                    {unlocked.size}/{ACHIEVEMENTS.length}
                  </span>
                </div>
                <div className="badge-grid">
                  {ACHIEVEMENTS.map((badge) => {
                    const has = unlocked.has(badge.id)
                    return (
                      <span
                        key={badge.id}
                        className={`badge${has ? ' is-on' : ''}`}
                        title={`${badge.name} — ${badge.description}`}
                      >
                        <span className="badge-icon" aria-hidden="true">
                          {badge.icon}
                        </span>
                        <span className="badge-name">{badge.name}</span>
                      </span>
                    )
                  })}
                </div>
              </div>

              <div className="panel board-panel">
                <div className="panel-head board-head">
                  <div>
                    <span className="eyebrow">Global</span>
                    <h3>Leaderboard</h3>
                  </div>
                  <span className={`api-pill ${boardState}`}>
                    <i />
                    {boardState === 'online'
                      ? 'API online'
                      : boardState === 'offline'
                        ? 'Local mode'
                        : 'Linking'}
                  </span>
                </div>

                {boardState === 'online' ? (
                  board.length > 0 ? (
                    <ol className="board-list">
                      {board.map((entry, index) => {
                        const entryMode = MODES.find((m) => m.id === entry.mode)
                        return (
                          <li className="board-row" key={`${entry.at}-${index}`}>
                            <span className="board-rank">{entry.rank}</span>
                            <span className="board-name">{entry.name}</span>
                            <span
                              className="board-mode"
                              style={{ color: entryMode?.accent }}
                            >
                              {entryMode?.code ?? entry.mode}
                            </span>
                            <span className="board-wpm">
                              <b>{Math.round(entry.wpm)}</b> wpm
                            </span>
                          </li>
                        )
                      })}
                    </ol>
                  ) : (
                    <p className="board-empty">
                      No scores yet. Finish a run to claim rank #1.
                    </p>
                  )
                ) : boardState === 'offline' ? (
                  <div className="board-offline">
                    <p>
                      Runs are saved on this device. Start the Java scores API for a
                      shared leaderboard:
                    </p>
                    <code>docker compose up --build</code>
                    <button className="btn btn-ghost btn-sm" onClick={loadBoard}>
                      Retry connection
                    </button>
                  </div>
                ) : (
                  <div className="board-loading" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <footer className="dash-footer">
          <span>TYPE VELOCITY · v1.0</span>
          <span>Saved on this device · works offline</span>
        </footer>
      </main>
    </div>
  )
}
