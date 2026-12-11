import type { Mode, RunResult } from '../types'

/** Standard typing metric: one "word" is five characters. */
export function wpm(correctChars: number, ms: number): number {
  if (ms <= 0) return 0
  return (correctChars / 5) / (ms / 60000)
}

export function rawWpm(chars: number, ms: number): number {
  if (ms <= 0) return 0
  return (chars / 5) / (ms / 60000)
}

export function accuracy(correct: number, total: number): number {
  if (total <= 0) return 100
  return (correct / total) * 100
}

/**
 * Consistency = 100 - coefficient of variation of per-second speeds.
 * A steady typist scores high, a spiky one low. Clamped to 0..100.
 */
export function consistency(samples: number[]): number {
  const relevant = samples.filter((s) => Number.isFinite(s) && s >= 0).slice(1)
  if (relevant.length < 2) return 100
  const mean = relevant.reduce((a, b) => a + b, 0) / relevant.length
  if (mean <= 0) return 0
  const variance =
    relevant.reduce((sum, s) => sum + (s - mean) ** 2, 0) / relevant.length
  const cv = Math.sqrt(variance) / mean
  return Math.max(0, Math.min(100, 100 * (1 - cv)))
}

/** Final run score. Accuracy is weighted heavily; combos add a little spice. */
export function scoreFor(args: {
  wpm: number
  accuracy: number
  maxCombo: number
  mode: Mode
  completed: boolean
}): number {
  const accFactor = Math.pow(Math.max(0, Math.min(1, args.accuracy / 100)), 1.6)
  const base = args.wpm * 10 * accFactor * args.mode.bonus
  const comboBonus = Math.min(500, args.maxCombo * 2)
  const finishBonus = args.completed ? 120 * args.mode.bonus : 0
  return Math.max(0, Math.round(base + comboBonus + finishBonus))
}

export function xpForScore(score: number): number {
  return Math.round(score / 10) + 10
}

const LEVEL_STEPS = [
  0, 300, 800, 1500, 2500, 4000, 6200, 9000, 12500, 17000, 22500, 30000,
]

export const RANK_TITLES = [
  'Cadet',
  'Cadet',
  'Navigator',
  'Navigator',
  'Pilot',
  'Pilot',
  'Commander',
  'Commander',
  'Captain',
  'Captain',
  'Legend',
  'Legend',
]

export interface LevelInfo {
  level: number
  title: string
  current: number
  needed: number
  progress: number
  toNext: number
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1
  for (let i = 0; i < LEVEL_STEPS.length; i++) {
    if (xp >= LEVEL_STEPS[i]) level = i + 1
  }
  const currentFloor = LEVEL_STEPS[level - 1] ?? 0
  const nextFloor = LEVEL_STEPS[level] ?? currentFloor + 10000
  const current = xp - currentFloor
  const needed = nextFloor - currentFloor
  return {
    level,
    title: RANK_TITLES[level - 1] ?? 'Legend',
    current,
    needed,
    progress: Math.max(0, Math.min(100, (current / needed) * 100)),
    toNext: Math.max(0, nextFloor - xp),
  }
}

export function dayKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`
}

/** Consecutive practice days, counting back from today (or yesterday if idle today). */
export function streakFrom(runs: RunResult[], now = Date.now()): number {
  if (runs.length === 0) return 0
  const days = new Set(runs.map((r) => dayKey(r.finishedAt)))
  const today = new Date(now)
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!days.has(dayKey(cursor.getTime()))) {
    cursor = new Date(cursor.getTime() - 86400000)
    if (!days.has(dayKey(cursor.getTime()))) return 0
  }
  let count = 0
  while (days.has(dayKey(cursor.getTime()))) {
    count++
    cursor = new Date(cursor.getTime() - 86400000)
  }
  return count
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`
}
