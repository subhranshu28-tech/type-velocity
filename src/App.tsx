import { useCallback, useEffect, useState } from 'react'
import type { Achievement, AchievementContext, ModeId, Profile, RunResult } from './types'
import { MODE_MAP } from './data/modes'
import { ACHIEVEMENTS } from './data/achievements'
import { levelInfo, streakFrom, xpForScore } from './lib/metrics'
import {
  loadProfile,
  loadRuns,
  saveProfile,
  saveRuns,
} from './lib/storage'
import { setSoundEnabled, playFinish, playRecord } from './lib/sound'
import { submitScore } from './lib/api'
import { Starfield } from './components/Starfield'
import { LoginScreen } from './screens/LoginScreen'
import { Dashboard } from './screens/Dashboard'
import { GameScreen } from './screens/GameScreen'
import { ResultsScreen } from './screens/ResultsScreen'

type Screen = 'login' | 'dashboard' | 'game' | 'results'

interface ResultBundle {
  run: RunResult
  xpGain: number
  unlocked: Achievement[]
  isRecord: boolean
  previousBest: number
  leveledUp: boolean
  level: number
  rank: string
}

export default function App() {
  const [profile, setProfile] = useState<Profile>(() => loadProfile())
  const [runs, setRuns] = useState<RunResult[]>(() => loadRuns())
  const [screen, setScreen] = useState<Screen>(() =>
    loadProfile().name ? 'dashboard' : 'login',
  )
  const [modeId, setModeId] = useState<ModeId>('speed')
  const [runKey, setRunKey] = useState(0)
  const [result, setResult] = useState<ResultBundle | null>(null)

  useEffect(() => {
    saveProfile(profile)
    setSoundEnabled(profile.sound)
  }, [profile])

  useEffect(() => {
    saveRuns(runs)
  }, [runs])

  const launch = (name: string) => {
    const next: Profile = {
      ...profile,
      name,
      createdAt: profile.createdAt || Date.now(),
    }
    setProfile(next)
    setScreen('dashboard')
  }

  const play = (id: ModeId) => {
    setModeId(id)
    setRunKey((k) => k + 1)
    setResult(null)
    setScreen('game')
  }

  const handleFinish = useCallback(
    (run: RunResult) => {
      const previousBest = profile.best[run.mode] ?? 0
      const isRecord = run.wpm > previousBest
      const xpGain = xpForScore(run.score) + (isRecord ? 25 : 0)

      const nextRuns = [run, ...runs].slice(0, 40)
      const plays = {
        ...profile.plays,
        [run.mode]: (profile.plays[run.mode] ?? 0) + 1,
      }
      const best = {
        ...profile.best,
        [run.mode]: Math.max(previousBest, run.wpm),
      }
      const base: Profile = {
        ...profile,
        totalRuns: profile.totalRuns + 1,
        totalChars: profile.totalChars + run.totalChars,
        totalTimeMs: profile.totalTimeMs + run.durationMs,
        plays,
        best,
      }

      const streak = streakFrom(nextRuns)
      const bestNumbers = Object.values(best).filter(
        (n): n is number => typeof n === 'number',
      )
      const ctx: AchievementContext = {
        run,
        profile: base,
        streak,
        bestWpm: bestNumbers.length ? Math.max(...bestNumbers) : 0,
        bestAccuracy: Math.max(...nextRuns.map((r) => r.accuracy), 0),
        modesPlayed: Object.values(plays).filter((n) => (n ?? 0) > 0).length,
      }
      const unlocked = ACHIEVEMENTS.filter(
        (a) => !base.achievements.includes(a.id) && a.check(ctx),
      )
      const updated: Profile = {
        ...base,
        xp: base.xp + xpGain,
        achievements: [...base.achievements, ...unlocked.map((a) => a.id)],
      }

      const before = levelInfo(profile.xp)
      const after = levelInfo(updated.xp)

      setProfile(updated)
      setRuns(nextRuns)
      setResult({
        run,
        xpGain,
        unlocked,
        isRecord,
        previousBest,
        leveledUp: after.level > before.level,
        level: after.level,
        rank: after.title,
      })
      setScreen('results')

      if (isRecord) playRecord()
      else playFinish()

      // Best effort: the Java scores API is optional.
      void submitScore({
        name: updated.name,
        mode: run.mode,
        wpm: run.wpm,
        accuracy: run.accuracy,
        score: run.score,
      })
    },
    [profile, runs],
  )

  const toggleSound = () => {
    setProfile((p) => ({ ...p, sound: !p.sound }))
  }

  return (
    <div className="app">
      <Starfield />

      {screen === 'login' && (
        <LoginScreen initialName={profile.name} onLaunch={launch} />
      )}

      {screen === 'dashboard' && (
        <Dashboard
          profile={profile}
          runs={runs}
          onPlay={play}
          onToggleSound={toggleSound}
          onChangePilot={() => setScreen('login')}
        />
      )}

      {screen === 'game' && (
        <GameScreen
          key={`${modeId}-${runKey}`}
          mode={MODE_MAP[modeId]}
          soundOn={profile.sound}
          onFinish={handleFinish}
          onQuit={() => setScreen('dashboard')}
        />
      )}

      {screen === 'results' && result && (
        <ResultsScreen
          run={result.run}
          mode={MODE_MAP[result.run.mode]}
          xpGain={result.xpGain}
          unlocked={result.unlocked}
          isRecord={result.isRecord}
          previousBest={result.previousBest}
          leveledUp={result.leveledUp}
          level={result.level}
          rank={result.rank}
          onRetry={() => play(result.run.mode)}
          onHome={() => setScreen('dashboard')}
        />
      )}

      {screen === 'results' && !result && (
        <Dashboard
          profile={profile}
          runs={runs}
          onPlay={play}
          onToggleSound={toggleSound}
          onChangePilot={() => setScreen('login')}
        />
      )}
    </div>
  )
}
