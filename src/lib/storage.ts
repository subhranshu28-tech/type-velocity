import type { Profile, RunResult } from '../types'

const PROFILE_KEY = 'type-velocity.profile.v1'
const RUNS_KEY = 'type-velocity.runs.v1'
const MAX_RUNS = 40

export const EMPTY_PROFILE: Profile = {
  name: '',
  createdAt: 0,
  xp: 0,
  sound: true,
  achievements: [],
  best: {},
  plays: {},
  totalRuns: 0,
  totalChars: 0,
  totalTimeMs: 0,
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function loadProfile(): Profile {
  const parsed = safeParse<Partial<Profile>>(read(PROFILE_KEY))
  if (!parsed || typeof parsed.name !== 'string' || !parsed.name.trim()) {
    return { ...EMPTY_PROFILE }
  }
  return {
    ...EMPTY_PROFILE,
    ...parsed,
    name: parsed.name.trim(),
    achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
    best: parsed.best ?? {},
    plays: parsed.plays ?? {},
  }
}

export function saveProfile(profile: Profile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    /* storage can be unavailable (private mode); the app still works in-session */
  }
}

export function loadRuns(): RunResult[] {
  const parsed = safeParse<RunResult[]>(read(RUNS_KEY))
  if (!Array.isArray(parsed)) return []
  return parsed
    .filter((r) => r && typeof r === 'object' && typeof r.wpm === 'number')
    .slice(0, MAX_RUNS)
}

export function saveRuns(runs: RunResult[]): void {
  try {
    localStorage.setItem(RUNS_KEY, JSON.stringify(runs.slice(0, MAX_RUNS)))
  } catch {
    /* ignore */
  }
}

export function clearAll(): void {
  try {
    localStorage.removeItem(PROFILE_KEY)
    localStorage.removeItem(RUNS_KEY)
  } catch {
    /* ignore */
  }
}

/** Unique id without relying on crypto.randomUUID (older mobile webviews). */
export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
