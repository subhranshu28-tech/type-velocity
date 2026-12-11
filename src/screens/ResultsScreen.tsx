import type { CSSProperties } from 'react'
import type { Achievement, Mode, ModeId, RunOutcome, RunResult } from '../types'
import { formatClock } from '../lib/metrics'
import { PerformanceChart } from '../components/Chart'
import { Icon, Logo } from '../components/Icons'
import type { IconName } from '../components/Icons'
import { useMemo } from 'react'

interface Props {
  run: RunResult
  mode: Mode
  xpGain: number
  unlocked: Achievement[]
  isRecord: boolean
  previousBest: number
  leveledUp: boolean
  level: number
  rank: string
  onRetry: () => void
  onHome: () => void
}

const MODE_ICON: Record<ModeId, IconName> = {
  racer: 'car',
  zombie: 'zombie',
  shooter: 'rocket',
  speed: 'runner',
}

const OUTCOME: Record<RunOutcome, { label: string; tone: 'ok' | 'warn' }> = {
  win: { label: 'Race won', tone: 'ok' },
  loss: { label: 'Race lost', tone: 'warn' },
  survived: { label: 'Horde survived', tone: 'ok' },
  overrun: { label: 'Overrun', tone: 'warn' },
  complete: { label: 'Run complete', tone: 'ok' },
}

function outcomeOf(run: RunResult) {
  if (run.outcome && OUTCOME[run.outcome]) return OUTCOME[run.outcome]
  return run.completed
    ? { label: 'Run complete', tone: 'ok' as const }
    : { label: 'Run ended early', tone: 'warn' as const }
}

export function ResultsScreen({
  run,
  mode,
  xpGain,
  unlocked,
  isRecord,
  previousBest,
  leveledUp,
  level,
  rank,
  onRetry,
  onHome,
}: Props) {
  const trouble = useMemo(
    () => Object.entries(run.mistakes).sort((a, b) => b[1] - a[1]).slice(0, 6),
    [run],
  )

  const metrics = [
    { label: 'Accuracy', value: `${Math.round(run.accuracy)}%`, hint: `${run.correctChars}/${run.totalChars} chars` },
    { label: 'Consistency', value: `${Math.round(run.consistency)}%`, hint: 'rhythm stability' },
    { label: 'Raw speed', value: `${Math.round(run.raw)}`, hint: 'wpm incl. errors' },
    { label: 'Max combo', value: `${run.maxCombo}`, hint: 'chars unbroken' },
    { label: 'Time', value: formatClock(run.durationMs), hint: 'at the keys' },
    { label: 'Words', value: `${run.wordsTyped}`, hint: 'completed' },
  ]

  return (
    <div
      className="screen results-screen"
      style={
        {
          '--m-accent': mode.accent,
          '--m-accent-2': mode.accent2,
        } as CSSProperties
      }
    >
      <header className="results-top">
        <div className="brand-row">
          <Logo size={30} />
          <span className="brand-name">
            TYPE <em>VELOCITY</em>
          </span>
        </div>
        <span className="results-meta">Flight record</span>
      </header>

      <main className="results-wrap">
        <section className={`results-card${isRecord ? ' is-record' : ''}`}>
          {isRecord && <div className="record-rays" aria-hidden="true" />}

          <div className="results-head">
            <span className="mode-chip">
              <Icon name={MODE_ICON[run.mode]} size={15} />
              {mode.name}
            </span>
            <span className={`run-status ${outcomeOf(run).tone}`}>
              {outcomeOf(run).label}
            </span>
          </div>

          <div className="score-hero">
            <div>
              <div className="big-wpm">
                {Math.round(run.wpm)}
                <span>wpm</span>
              </div>
              <div className="score-line">
                <span className="score-pill">{run.score.toLocaleString()} pts</span>
                <span className="xp-pill">+{xpGain} XP</span>
                {isRecord && (
                  <span className="record-pill">
                    <Icon name="trophy" size={14} /> New personal best
                  </span>
                )}
                {!isRecord && previousBest > 0 && (
                  <span className="prev-pill">best {Math.round(previousBest)} wpm</span>
                )}
              </div>
            </div>
            <div className="hero-side">
              {leveledUp ? (
                <div className="level-up">
                  <Icon name="spark" size={18} />
                  <div>
                    <b>Level {level} reached</b>
                    <span>{rank} rank unlocked</span>
                  </div>
                </div>
              ) : (
                <div className="rank-stamp">
                  <span>Rank</span>
                  <b>{rank}</b>
                  <i>Level {level}</i>
                </div>
              )}
            </div>
          </div>

          <div className="metric-grid">
            {metrics.map((m) => (
              <div className="metric" key={m.label}>
                <span>{m.label}</span>
                <b>{m.value}</b>
                <i>{m.hint}</i>
              </div>
            ))}
          </div>

          <div className="results-panels">
            <section className="panel chart-panel">
              <div className="panel-head">
                <div>
                  <span className="eyebrow">Telemetry</span>
                  <h3>Speed curve</h3>
                </div>
                <span className="chart-avg">avg {Math.round(run.wpm)} wpm</span>
              </div>
              <PerformanceChart samples={run.samples} average={run.wpm} accent={mode.accent} />
            </section>

            <aside className="side-stack">
              <div className="panel">
                <div className="panel-head">
                  <div>
                    <span className="eyebrow">Fault report</span>
                    <h3>Trouble keys</h3>
                  </div>
                </div>
                {trouble.length === 0 ? (
                  <p className="clean-run">
                    <Icon name="check" size={16} /> Clean sweep. No recurring misses.
                  </p>
                ) : (
                  <div className="trouble-row">
                    {trouble.map(([key, count]) => (
                      <span className="keycap" key={key} title={`Missed ${count} times`}>
                        <b>{key === ' ' || key === '␣' ? 'space' : key}</b>
                        <i>{count}</i>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="panel-head">
                  <div>
                    <span className="eyebrow">Unlocked</span>
                    <h3>New badges</h3>
                  </div>
                </div>
                {unlocked.length === 0 ? (
                  <p className="clean-run muted">No new badges this run. Keep pushing.</p>
                ) : (
                  <ul className="unlock-list">
                    {unlocked.map((badge) => (
                      <li key={badge.id}>
                        <span aria-hidden="true">{badge.icon}</span>
                        <div>
                          <b>{badge.name}</b>
                          <i>{badge.description}</i>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>

          <div className="results-actions">
            <button className="btn btn-primary" onClick={onRetry}>
              <Icon name="refresh" size={17} />
              Run it again
            </button>
            <button className="btn btn-ghost" onClick={onHome}>
              <Icon name="home" size={17} />
              Back to flight deck
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}
