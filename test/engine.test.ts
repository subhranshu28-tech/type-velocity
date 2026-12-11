import { describe, expect, it } from 'vitest'
import {
  buildWords,
  emptyModel,
  eraseChar,
  typeChar,
  wordAt,
} from '../src/hooks/useTypingEngine'
import { accuracy, consistency, levelInfo, scoreFor, streakFrom, wpm } from '../src/lib/metrics'
import { MODE_MAP } from '../src/data/modes'
import type { Model } from '../src/hooks/useTypingEngine'
import type { RunResult } from '../src/types'

function run(text: string, input: string) {
  const words = buildWords(text)
  let model: Model = emptyModel(text.length)
  let finished = false
  for (const ch of input) {
    const out = typeChar(model, ch, text, words)
    model = out.model
    finished = out.finished
    if (finished) break
  }
  return { model, finished, words }
}

describe('typing engine', () => {
  it('marks correct characters and finishes at the end', () => {
    const { model, finished } = run('hello', 'hello')
    expect(finished).toBe(true)
    expect(model.correct).toBe(5)
    expect(model.typed).toBe(5)
    expect(model.statuses).toBe('ccccc')
    expect(model.maxCombo).toBe(5)
  })

  it('records wrong characters and keeps going', () => {
    const { model } = run('hello', 'hxllo')
    expect(model.correct).toBe(4)
    expect(model.typed).toBe(5)
    expect(model.statuses).toBe('cwccc')
    expect(model.mistakes).toEqual({ e: 1 })
  })

  it('moves between words only on space', () => {
    const { model } = run('ab cd', 'ab ')
    expect(model.cursor).toBe(3)
    expect(model.wordsDone).toBe(1)
    expect(wordAt(buildWords('ab cd'), 3)).toBe(1)
  })

  it('cannot type letters before pressing space and counts an error', () => {
    const { model } = run('ab cd', 'abc')
    expect(model.cursor).toBe(2)
    expect(model.typed).toBe(3)
    expect(model.mistakes['␣']).toBe(1)
    expect(model.combo).toBe(0)
  })

  it('skips the rest of a word when space is pressed early', () => {
    const { model } = run('hello world', 'he ')
    expect(model.cursor).toBe(6)
    expect(model.statuses.slice(0, 6)).toBe('ccwwwp')
    expect(model.typed).toBe(5)
    expect(model.correct).toBe(2)
  })

  it('backspace clears the previous character and its credit', () => {
    let model: Model = emptyModel(5)
    const words = buildWords('hello')
    for (const ch of 'hel') model = typeChar(model, ch, 'hello', words).model
    expect(model.cursor).toBe(3)
    model = eraseChar(model)
    expect(model.cursor).toBe(2)
    expect(model.correct).toBe(2)
    expect(model.statuses).toBe('ccppp')
    model = typeChar(model, 'l', 'hello', words).model
    expect(model.cursor).toBe(3)
    expect(model.correct).toBe(3)
  })

  it('does not backspace past the start', () => {
    const model = eraseChar(emptyModel(4))
    expect(model.cursor).toBe(0)
  })

  it('treats a word goal as finished even without a trailing space', () => {
    const { model, finished } = run('one two', 'one two')
    expect(finished).toBe(true)
    expect(model.correct).toBe(7)
  })
})

describe('metrics', () => {
  it('computes wpm from five-character words', () => {
    expect(wpm(250, 60_000)).toBeCloseTo(50)
    expect(wpm(0, 1000)).toBe(0)
  })

  it('computes accuracy', () => {
    expect(accuracy(90, 100)).toBe(90)
    expect(accuracy(0, 0)).toBe(100)
  })

  it('scores accuracy more heavily than raw speed', () => {
    const mode = MODE_MAP.speed
    const perfect = scoreFor({ wpm: 60, accuracy: 100, maxCombo: 300, mode, completed: true })
    const sloppy = scoreFor({ wpm: 60, accuracy: 70, maxCombo: 300, mode, completed: true })
    expect(perfect).toBeGreaterThan(sloppy)
  })

  it('rewards consistent rhythm', () => {
    expect(consistency([60, 60, 60, 60])).toBe(100)
    expect(consistency([0, 120, 0, 120])).toBeLessThan(30)
  })

  it('levels up with xp', () => {
    expect(levelInfo(0).level).toBe(1)
    expect(levelInfo(300).level).toBe(2)
    expect(levelInfo(99999).title).toBe('Legend')
  })

  it('counts consecutive practice days', () => {
    const now = new Date('2026-05-10T18:00:00').getTime()
    const make = (day: number): RunResult => ({
      id: String(day),
      mode: 'speed',
      wpm: 50,
      raw: 52,
      accuracy: 97,
      consistency: 80,
      score: 400,
      correctChars: 100,
      totalChars: 105,
      wordsTyped: 20,
      durationMs: 30000,
      maxCombo: 40,
      mistakes: {},
      samples: [],
      finishedAt: new Date(2026, 4, day, 12).getTime(),
      completed: true,
    })
    expect(streakFrom([make(10), make(9), make(8)], now)).toBe(3)
    expect(streakFrom([make(10), make(8)], now)).toBe(1)
    expect(streakFrom([make(7), make(6)], now)).toBe(0)
  })
})
