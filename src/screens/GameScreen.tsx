import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import type { Mode, RunResult } from '../types'
import { buildText } from '../data/words'
import { MODE_POOL, MODE_GOAL, RACER_RIVAL_MS } from '../data/modes'
import { useTypingEngine } from '../hooks/useTypingEngine'
import { formatClock } from '../lib/metrics'
import { playError, playKey } from '../lib/sound'
import { TypingArea } from '../components/TypingArea'
import { GameStage } from '../components/GameStage'
import { Icon } from '../components/Icons'

interface Props {
  mode: Mode
  soundOn: boolean
  onFinish: (run: RunResult) => void
  onQuit: () => void
}

const MODE_ICON = {
  racer: 'car',
  zombie: 'zombie',
  shooter: 'rocket',
  speed: 'runner',
} as const

/** Invisible sentinel keeps mobile backspace detectable on an "empty" field. */
const SENTINEL = '\u200b'

export function GameScreen({ mode, soundOn, onFinish, onQuit }: Props) {
  const [text] = useState(() => buildText(MODE_POOL[mode.id], mode.words))
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [focused, setFocused] = useState(false)
  const [quitOpen, setQuitOpen] = useState(false)
  const [viewportHeight, setViewportHeight] = useState<number | null>(null)

  const feedback = useCallback(
    (correct: boolean) => {
      if (!soundOn) return
      if (correct) playKey()
      else {
        playError()
      }
    },
    [soundOn],
  )

  const engine = useTypingEngine({ text, mode, onFinish, onFeedback: feedback })

  const focusInput = useCallback(() => {
    const el = inputRef.current
    if (!el) return
    try {
      el.focus({ preventScroll: true })
      el.setSelectionRange(SENTINEL.length, SENTINEL.length)
    } catch {
      el.focus()
    }
  }, [])

  /* Ask for focus right away so the mobile keyboard opens from the launch tap. */
  useEffect(() => {
    const id = window.setTimeout(focusInput, 60)
    return () => window.clearTimeout(id)
  }, [focusInput])

  /* Track the on-screen keyboard so the HUD never hides behind it. */
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setViewportHeight(vv.height)
    update()
    vv.addEventListener('resize', update)
    return () => vv.removeEventListener('resize', update)
  }, [])

  /* Pause when the tab is buried, resume focus when the countdown clears. */
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) engine.pause()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [engine])

  useEffect(() => {
    if (engine.phase === 'running') focusInput()
  }, [engine.phase, focusInput])

  const requestQuit = useCallback(() => {
    setQuitOpen(true)
    engine.pause()
  }, [engine])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        if (quitOpen) {
          setQuitOpen(false)
          engine.resume()
          focusInput()
        } else {
          requestQuit()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [quitOpen, engine, focusInput, requestQuit])

  const handleInput = (e: FormEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget
    const raw = el.value
    // The field always holds one zero-width sentinel. Losing it means the
    // user pressed backspace; anything else is freshly typed text.
    const keptSentinel = raw.includes(SENTINEL)
    const typed = keptSentinel ? raw.split(SENTINEL).join('') : raw
    el.value = SENTINEL
    try {
      el.setSelectionRange(SENTINEL.length, SENTINEL.length)
    } catch {
      /* noop */
    }

    if (!keptSentinel && !typed) {
      engine.handleBackspace()
      return
    }
    if (typed) engine.handleChar(typed)
  }

  const cancelQuit = () => {
    setQuitOpen(false)
    engine.resume()
    focusInput()
  }

  const phase = engine.phase
  const wrong = useMemo(() => {
    const statuses = engine.model.statuses
    let count = 0
    for (let i = 0; i < statuses.length; i++) if (statuses[i] === 'w') count++
    return count
  }, [engine.model.statuses])

  const textProgress = Math.min(
    100,
    (engine.model.cursor / Math.max(1, text.length)) * 100,
  )
  const rivalProgress =
    mode.id === 'racer' ? Math.min(100, (engine.elapsed / RACER_RIVAL_MS) * 100) : 0

  /* Racer: the rival takes the flag if you are not home by 38 seconds. */
  useEffect(() => {
    if (mode.id !== 'racer' || engine.phase !== 'running') return
    if (engine.elapsed >= RACER_RIVAL_MS) engine.forceFinish()
  }, [mode.id, engine.phase, engine.elapsed, engine])

  /* Zombie: a full breach ends the run early (after a short grace period). */
  useEffect(() => {
    if (mode.id !== 'zombie' || engine.phase !== 'running') return
    if (engine.elapsed > 4000 && wrong >= (mode.breach ?? 12)) engine.forceFinish()
  }, [mode.id, mode.breach, engine.phase, engine.elapsed, wrong, engine])

  const accentStyle = {
    '--m-accent': mode.accent,
    '--m-accent-2': mode.accent2,
    ...(viewportHeight ? { '--app-vh': `${viewportHeight}px` } : null),
  } as CSSProperties

  return (
    <div
      className={`screen game-screen${viewportHeight ? ' has-vh' : ''}${viewportHeight !== null && viewportHeight < 500 ? ' is-compact' : ''}`}
      style={accentStyle}
      onPointerDown={(e) => {
        if (engine.phase !== 'running') return
        if ((e.target as HTMLElement).closest('button')) return
        focusInput()
      }}
    >
      <textarea
        ref={inputRef}
        className="capture"
        aria-label="Typing input"
        defaultValue={SENTINEL}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        inputMode="text"
        enterKeyHint="done"
        tabIndex={0}
        onInput={handleInput}
        onSelect={(e) => {
          const el = e.currentTarget
          if (el.selectionStart !== SENTINEL.length || el.selectionEnd !== SENTINEL.length) {
            el.setSelectionRange(SENTINEL.length, SENTINEL.length)
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          if (!quitOpen) engine.pause()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Tab') e.preventDefault()
          if (e.key === 'Enter') {
            e.preventDefault()
            engine.handleChar(' ')
          }
          if (
            e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown' ||
            e.key === 'Home' ||
            e.key === 'End'
          ) {
            e.preventDefault()
          }
          if (e.key === 'Escape') {
            e.preventDefault()
            requestQuit()
          }
        }}
        onPaste={(e) => e.preventDefault()}
      />

      <header className="game-top">
        <button className="icon-btn quit-btn" type="button" onClick={requestQuit} aria-label="Quit run">
          <Icon name="close" size={18} />
        </button>

        <div className="game-mode">
          <span className="mode-badge">
            <Icon name={MODE_ICON[mode.id]} size={18} />
          </span>
          <div>
            <b>{mode.name}</b>
            <i>
              {mode.code} · {MODE_GOAL[mode.id]}
            </i>
          </div>
        </div>

        <div className="game-timer">
          <span>{formatClock(mode.duration > 0 ? engine.remainingMs : engine.elapsed)}</span>
          <i>{mode.duration > 0 ? 'remaining' : 'elapsed'}</i>
        </div>
      </header>

      <div className="hud-row">
        <div className="hud">
          <span>Speed</span>
          <b>
            {Math.round(engine.liveWpm)}
            <i>wpm</i>
          </b>
        </div>
        <div className="hud">
          <span>Accuracy</span>
          <b>
            {Math.round(engine.liveAccuracy)}
            <i>%</i>
          </b>
        </div>
        <div className="hud">
          <span>Combo</span>
          <b className={engine.model.combo >= 50 ? 'hot' : ''}>
            {engine.model.combo}
            <i>x</i>
          </b>
        </div>
        <div className="hud">
          <span>Words</span>
          <b>
            {engine.model.wordsDone}
            <i>done</i>
          </b>
        </div>
      </div>

      <div className="progress-track" aria-hidden="true">
        <i style={{ width: `${engine.progress}%` }} />
      </div>

      <GameStage
        mode={mode.id}
        phase={phase}
        progress={textProgress}
        rivalProgress={rivalProgress}
        wordsDone={engine.model.wordsDone}
        wrong={wrong}
        breach={mode.breach ?? 12}
        accuracy={engine.liveAccuracy}
      />

      <TypingArea
        words={engine.words}
        statuses={engine.model.statuses}
        currentWord={engine.currentWord}
        caret={engine.caret}
        focused={focused && phase === 'running'}
        dimmed={phase !== 'running'}
      />

      <footer className="game-foot">
        <span>
          <kbd>space</kbd> next word
        </span>
        <span>
          <kbd>⌫</kbd> fix a miss
        </span>
        <span>
          <kbd>esc</kbd> quit run
        </span>
      </footer>

      {phase === 'countdown' && (
        <div className="overlay countdown-overlay" onClick={focusInput}>
          <span className="countdown-label">Get ready</span>
          <span className="countdown-number" key={engine.countdown}>
            {engine.countdown > 0 ? engine.countdown : 'GO'}
          </span>
          <span className="countdown-hint">Start typing when the signal goes green</span>
        </div>
      )}

      {phase === 'paused' && !quitOpen && (
        <div className="overlay pause-overlay">
          <span className="overlay-kicker">Signal paused</span>
          <h2>Take a breath, pilot.</h2>
          <p>Your clock is frozen. The run picks up exactly where you left it.</p>
          <div className="overlay-actions">
            <button
              className="btn btn-primary"
              onClick={() => {
                engine.resume()
                focusInput()
              }}
            >
              Resume run
            </button>
            <button className="btn btn-ghost" onClick={requestQuit}>
              End run
            </button>
          </div>
        </div>
      )}

      {quitOpen && (
        <div className="overlay modal-overlay">
          <div className="modal">
            <span className="overlay-kicker">Abort mission?</span>
            <h2>Leave this run?</h2>
            <p>This attempt won't be saved to your flight log or XP.</p>
            <div className="overlay-actions">
              <button className="btn btn-ghost" onClick={cancelQuit}>
                Keep typing
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  engine.quit()
                  onQuit()
                }}
              >
                End run
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
