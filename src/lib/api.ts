import type { ModeId } from '../types'

export interface ScoreEntry {
  rank: number
  name: string
  mode: string
  wpm: number
  accuracy: number
  score: number
  at: number
}

export interface ScorePayload {
  name: string
  mode: ModeId
  wpm: number
  accuracy: number
  score: number
}

/** Empty by default: the Java server serves the app and the API on one origin. */
const BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? ''

async function request<T>(path: string, init?: RequestInit, timeoutMs = 2500): Promise<T | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchLeaderboard(
  mode: ModeId | 'all' = 'all',
  limit = 8,
): Promise<ScoreEntry[] | null> {
  const data = await request<{ entries: ScoreEntry[] }>(
    `/api/leaderboard?mode=${encodeURIComponent(mode)}&limit=${limit}`,
  )
  return Array.isArray(data?.entries) ? data.entries : null
}

export async function submitScore(payload: ScorePayload): Promise<{ rank: number } | null> {
  return request<{ rank: number }>('/api/scores', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}
