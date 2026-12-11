import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Mode, RunOutcome, RunResult } from '../types'
import { accuracy as acc, consistency, rawWpm, scoreFor, wpm } from '../lib/metrics'
import { uid } from '../lib/storage'

export type Phase = 'countdown' | 'running' | 'paused' | 'done'

export interface WordSpan {
  text: string
  start: number
  end: number
}

export interface Model {
  cursor: number
  statuses: string
  typed: number
  correct: number
  combo: number
  maxCombo: number
  mistakes: Record<string, number>
  wordsDone: number
}

export interface CharOutcome {
  model: Model
  correct: boolean
  finished: boolean
}

export function buildWords(text: string): WordSpan[] {
  const words: WordSpan[] = []
  let start = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ') {
      words.push({ text: text.slice(start, i), start, end: i })
      start = i + 1
    }
  }
  words.push({ text: text.slice(start), start, end: text.length })
  return words
}

export function wordAt(words: WordSpan[], cursor: number): number {
  for (let i = 0; i < words.length; i++) {
    if (cursor >= words[i].start && cursor <= words[i].end) return i
  }
  return words.length - 1
}

function setStatus(statuses: string, index: number, value: 'p' | 'c' | 'w'): string {
  return statuses.slice(0, index) + value + statuses.slice(index + 1)
}

export function emptyModel(length: number): Model {
  return {
    cursor: 0,
    statuses: 'p'.repeat(length),
    typed: 0,
    correct: 0,
    combo: 0,
    maxCombo: 0,
    mistakes: {},
    wordsDone: 0,
  }
}

/**
 * Apply one typed character to a run. Pure, so the typing rules are easy to
 * reason about (and to test) outside React.
 */
export function typeChar(
  m: Model,
  rawChar: string,
  source: string,
  words: WordSpan[],
): CharOutcome {
  if (m.cursor >= source.length) return { model: m, correct: true, finished: true }

  const target = source[m.cursor]
  const targetIsSpace = target === ' '
  const typedChar = rawChar === '\n' || rawChar === '\t' ? ' ' : rawChar

  if (typedChar === ' ') {
    if (targetIsSpace) {
      const next: Model = {
        ...m,
        statuses: setStatus(m.statuses, m.cursor, 'c'),
        cursor: m.cursor + 1,
        typed: m.typed + 1,
        correct: m.correct + 1,
        combo: m.combo + 1,
        maxCombo: Math.max(m.maxCombo, m.combo + 1),
        wordsDone: m.wordsDone + 1,
      }
      return { model: next, correct: true, finished: next.cursor >= source.length }
    }

    // Space pressed mid-word: skip to the next word, missing the rest.
    const word = words[wordAt(words, m.cursor)]
    const from = m.cursor
    const to = word.end
    const missed = Math.max(0, to - from)
    let statuses = m.statuses
    let mistakes = m.mistakes
    for (let i = from; i < to; i++) {
      statuses = setStatus(statuses, i, 'w')
      mistakes = { ...mistakes, [source[i]]: (mistakes[source[i]] ?? 0) + 1 }
    }
    const nextCursor = Math.min(source.length, word.end + 1)
    return {
      model: {
        ...m,
        statuses,
        cursor: nextCursor,
        typed: m.typed + missed,
        combo: 0,
        mistakes,
      },
      correct: false,
      finished: nextCursor >= source.length,
    }
  }

  if (targetIsSpace) {
    // A letter where a space belongs: count it as an error, stay put.
    return {
      model: {
        ...m,
        typed: m.typed + 1,
        combo: 0,
        mistakes: { ...m.mistakes, '␣': (m.mistakes['␣'] ?? 0) + 1 },
      },
      correct: false,
      finished: false,
    }
  }

  const matches = typedChar === target
  const next: Model = {
    ...m,
    statuses: setStatus(m.statuses, m.cursor, matches ? 'c' : 'w'),
    cursor: m.cursor + 1,
    typed: m.typed + 1,
    correct: matches ? m.correct + 1 : m.correct,
    combo: matches ? m.combo + 1 : 0,
    maxCombo: matches ? Math.max(m.maxCombo, m.combo + 1) : m.maxCombo,
    mistakes: matches
      ? m.mistakes
      : { ...m.mistakes, [target]: (m.mistakes[target] ?? 0) + 1 },
  }
  return { model: next, correct: matches, finished: next.cursor >= source.length }
}

export function eraseChar(m: Model): Model {
  if (m.cursor === 0) return m
  const prev = m.cursor - 1
  const prevStatus = m.statuses[prev]
  return {
    ...m,
    cursor: prev,
    statuses: setStatus(m.statuses, prev, 'p'),
    correct: prevStatus === 'c' ? Math.max(0, m.correct - 1) : m.correct,
    combo: 0,
  }
}

interface Options {
  text: string
  mode: Mode
  onFinish: (run: RunResult) => void
  onFeedback?: (correct: boolean) => void
}

export function useTypingEngine({ text, mode, onFinish, onFeedback }: Options) {
  const words = useMemo(() => buildWords(text), [text])
  const [phase, setPhase] = useState<Phase>('countdown')
  const [countdown, setCountdown] = useState(3)
  const [model, setModel] = useState<Model>(() => emptyModel(text.length))
  const [elapsed, setElapsed] = useState(0)

  const modelRef = useRef(model)
  const phaseRef = useRef<Phase>('countdown')
  const elapsedRef = useRef(0)
  const startedAtRef = useRef(0)
  const pausedTotalRef = useRef(0)
  const pausedAtRef = useRef(0)
  const samplesRef = useRef<number[]>([])
  const lastSampleCorrectRef = useRef(0)
  const finishedRef = useRef(false)
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish
  const onFeedbackRef = useRef(onFeedback)
  onFeedbackRef.current = onFeedback
  const wordsRef = useRef(words)
  wordsRef.current = words
  const textRef = useRef(text)
  textRef.current = text
  const modeRef = useRef(mode)
  modeRef.current = mode

  const commit = useCallback((next: Model) => {
    modelRef.current = next
    setModel(next)
  }, [])

  const setPhaseBoth = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const finish = useCallback((reason: 'text' | 'time') => {
    if (finishedRef.current) return
    finishedRef.current = true
    const m = modelRef.current
    if (phaseRef.current === 'running') {
      elapsedRef.current = performance.now() - startedAtRef.current - pausedTotalRef.current
    }
    const limitMs = modeRef.current.duration > 0 ? modeRef.current.duration * 1000 : 0
    const durationMs = Math.max(
      1,
      limitMs > 0 ? Math.min(elapsedRef.current, limitMs) : elapsedRef.current,
    )
    const correctChars = Math.max(0, m.correct)
    const wordsDone = m.wordsDone + (m.cursor >= textRef.current.length ? 1 : 0)
    const accuracyPct = m.typed > 0 ? acc(correctChars, m.typed) : 0
    const wrongChars = m.statuses.split('w').length - 1
    const completed =
      (reason === 'text' || (limitMs > 0 && reason === 'time')) && m.typed > 0
    const run: RunResult = {
      id: uid(),
      mode: modeRef.current.id,
      wpm: round1(wpm(correctChars, durationMs)),
      raw: round1(rawWpm(m.typed, durationMs)),
      accuracy: round1(accuracyPct),
      consistency: round1(m.typed > 0 ? consistency(samplesRef.current) : 0),
      score: 0,
      correctChars,
      totalChars: m.typed,
      wordsTyped: wordsDone,
      durationMs,
      maxCombo: m.maxCombo,
      mistakes: { ...m.mistakes },
      samples: [...samplesRef.current],
      finishedAt: Date.now(),
      completed,
      outcome: outcomeFor(modeRef.current, reason, wrongChars),
    }
    run.score = scoreFor({
      wpm: run.wpm,
      accuracy: run.accuracy,
      maxCombo: run.maxCombo,
      mode: modeRef.current,
      completed,
    })
    setPhaseBoth('done')
    onFinishRef.current(run)
  }, [setPhaseBoth])

  /* ---- countdown ---- */
  useEffect(() => {
    if (phaseRef.current !== 'countdown') return
    const timer = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(timer)
          startedAtRef.current = performance.now()
          elapsedRef.current = 0
          setPhaseBoth('running')
          return 0
        }
        return c - 1
      })
    }, 750)
    return () => clearInterval(timer)
  }, [setPhaseBoth])

  /* ---- clock ---- */
  useEffect(() => {
    if (phase !== 'running') return
    const tick = () => {
      const now = performance.now()
      const ms = now - startedAtRef.current - pausedTotalRef.current
      elapsedRef.current = ms
      setElapsed(ms)

      const secs = Math.floor(ms / 1000)
      while (samplesRef.current.length < secs) {
        const gained = modelRef.current.correct - lastSampleCorrectRef.current
        lastSampleCorrectRef.current = modelRef.current.correct
        samplesRef.current.push(round1(gained * 12))
      }

      const limit = modeRef.current.duration * 1000
      if (limit > 0 && ms >= limit) finish('time')
    }
    const interval = setInterval(tick, 120)
    tick()
    return () => clearInterval(interval)
  }, [phase, finish])

  const pause = useCallback(() => {
    if (phaseRef.current !== 'running') return
    pausedAtRef.current = performance.now()
    setPhaseBoth('paused')
  }, [setPhaseBoth])

  const resume = useCallback(() => {
    if (phaseRef.current !== 'paused') return
    pausedTotalRef.current += performance.now() - pausedAtRef.current
    setPhaseBoth('running')
  }, [setPhaseBoth])

  const handleChar = useCallback(
    (raw: string) => {
      if (phaseRef.current !== 'running' || finishedRef.current) return
      const chunk = raw.replace(/\s/g, ' ')
      for (const ch of chunk) {
        if (phaseRef.current !== 'running' || finishedRef.current) return
        const outcome = typeChar(
          modelRef.current,
          ch,
          textRef.current,
          wordsRef.current,
        )
        commit(outcome.model)
        onFeedbackRef.current?.(outcome.correct)
        if (outcome.finished) {
          finish('text')
          return
        }
      }
    },
    [commit, finish],
  )

  const forceFinish = useCallback(() => {
    if (phaseRef.current === 'running') finish('time')
  }, [finish])

  const handleBackspace = useCallback(() => {
    if (phaseRef.current !== 'running' || finishedRef.current) return
    commit(eraseChar(modelRef.current))
  }, [commit])

  const quit = useCallback(() => {
    finishedRef.current = true
    setPhaseBoth('done')
  }, [setPhaseBoth])

  const currentWord = wordAt(words, Math.min(model.cursor, text.length))
  const activeWord = words[currentWord]
  const caret = Math.max(
    0,
    Math.min(
      activeWord ? activeWord.text.length : 0,
      model.cursor - (activeWord?.start ?? 0),
    ),
  )
  const limitMs = mode.duration > 0 ? mode.duration * 1000 : 0
  const remainingMs = limitMs > 0 ? Math.max(0, limitMs - elapsed) : 0
  const progress =
    limitMs > 0
      ? Math.min(100, (elapsed / limitMs) * 100)
      : Math.min(100, (model.cursor / Math.max(1, text.length)) * 100)

  return {
    phase,
    countdown,
    model,
    words,
    currentWord,
    caret,
    elapsed,
    remainingMs,
    progress,
    liveWpm: wpm(model.correct, Math.max(elapsed, 500)),
    liveAccuracy: acc(model.correct, model.typed),
    pause,
    resume,
    quit,
    forceFinish,
    handleChar,
    handleBackspace,
  }
}

function outcomeFor(mode: Mode, reason: 'text' | 'time', wrongChars: number): RunOutcome {
  if (mode.id === 'racer') return reason === 'text' ? 'win' : 'loss'
  if (mode.id === 'zombie') return wrongChars < (mode.breach ?? 12) ? 'survived' : 'overrun'
  return 'complete'
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}
