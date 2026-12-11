import type { ModeId } from '../types'
import type { Phase } from '../hooks/useTypingEngine'

interface Props {
  mode: ModeId
  phase: Phase
  progress: number
  rivalProgress: number
  wordsDone: number
  wrong: number
  breach: number
  accuracy: number
}

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/** The animated "mini-game" strip. One engine, four different worlds. */
export function GameStage({
  mode,
  phase,
  progress,
  rivalProgress,
  wordsDone,
  wrong,
  breach,
  accuracy,
}: Props) {
  const paused = phase !== 'running'
  const p = clamp(progress)
  const rival = clamp(rivalProgress)

  if (mode === 'racer') {
    return (
      <div className="stage stage-racer" data-paused={paused}>
        <div className="race">
          <span className="race-tag rival">RIVAL</span>
          <span className="race-tag you">YOU</span>
          <div className="race-lane lane-rival">
            <span className="race-car rival" style={{ left: `${6 + rival * 0.78}%` }}>
              🚙
            </span>
          </div>
          <div className="race-lane lane-you">
            <span className="race-car you" style={{ left: `${6 + p * 0.78}%` }}>
              🏎️
            </span>
          </div>
          <span className="finish-flag">🏁</span>
          <span className="speed-lines" aria-hidden="true" />
        </div>
        <div className="stage-footer">
          <span>
            <b>{Math.round(p)}%</b> of the track
          </span>
          <span>
            rival <b>{Math.round(rival)}%</b>
          </span>
        </div>
      </div>
    )
  }

  if (mode === 'zombie') {
    const threat = Math.min(1, wrong / Math.max(1, breach))
    return (
      <div
        className="stage stage-zombie"
        data-paused={paused}
        data-danger={threat > 0.66}
      >
        <div className="zombie-scene">
          <span className="barricade">🛡️</span>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="zombie"
              style={{
                left: `${Math.max(14, 76 + i * 5 - threat * 68)}%`,
                animationDelay: `${i * -0.8}s`,
              }}
            >
              🧟
            </span>
          ))}
          <span className="zombie-ground" />
          <span className="danger-wash" aria-hidden="true" />
        </div>
        <div className="stage-footer">
          <span>
            <b>{wordsDone}</b> dropped
          </span>
          <span className={threat > 0.66 ? 'danger' : ''}>
            barricade <b>{Math.max(0, breach - wrong)}</b>/{breach}
            <span className="accuracy-inline"> · {Math.round(accuracy)}% acc</span>
          </span>
        </div>
      </div>
    )
  }

  if (mode === 'shooter') {
    const shield = Math.max(0, 3 - Math.floor(wrong / 3))
    return (
      <div className="stage stage-shooter" data-paused={paused} data-shield={shield}>
        <div className="shooter-scene">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="asteroid"
              style={{
                left: `${10 + i * 19}%`,
                animationDelay: `${i * -1.35}s`,
                animationDuration: `${2.8 + (i % 3) * 0.7}s`,
              }}
            >
              ☄️
            </span>
          ))}
          <span className="laser" key={wordsDone} aria-hidden="true" />
          <span className="ship">🚀</span>
          <span className="shooter-stars" aria-hidden="true" />
        </div>
        <div className="stage-footer">
          <span>
            <b>{wordsDone}</b> asteroids destroyed
          </span>
          <span className={shield <= 1 ? 'danger' : ''}>shield <b>{shield}</b>/3</span>
        </div>
      </div>
    )
  }

  return (
    <div className="stage stage-runner" data-paused={paused}>
      <div className="run-scene">
        <span className="run-ground" />
        <span className="run-runner" style={{ left: `${5 + p * 0.8}%` }}>
          🏃
        </span>
        <span className="run-flag">🏁</span>
        <span className="run-dust" aria-hidden="true" />
      </div>
      <div className="stage-footer">
        <span>
          <b>{Math.round(p)}%</b> of the track
        </span>
        <span>keep the rhythm</span>
      </div>
    </div>
  )
}
