import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchLeaderboard, submitScore } from '../src/lib/api'

const entry = {
  rank: 1,
  name: 'Vega',
  mode: 'racer',
  wpm: 55.5,
  accuracy: 97.5,
  score: 820,
  at: 1,
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('leaderboard client', () => {
  it('reads the leaderboard with mode and limit', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ entries: [entry] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const entries = await fetchLeaderboard('racer', 5)

    expect(entries).toEqual([entry])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/leaderboard?mode=racer&limit=5')
  })

  it('posts a score as JSON', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ rank: 2 }), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await submitScore({
      name: 'Vega',
      mode: 'zombie',
      wpm: 44,
      accuracy: 96,
      score: 700,
    })

    expect(result).toEqual({ rank: 2 })
    const init = fetchMock.mock.calls[0]![1] as RequestInit
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toMatchObject({ name: 'Vega', mode: 'zombie' })
  })

  it('degrades to null when the API is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('offline')
    }))

    await expect(fetchLeaderboard()).resolves.toBeNull()
    await expect(
      submitScore({ name: 'Vega', mode: 'speed', wpm: 30, accuracy: 90, score: 200 }),
    ).resolves.toBeNull()
  })
})
