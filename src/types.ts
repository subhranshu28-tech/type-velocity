export type ModeId = 'racer' | 'zombie' | 'shooter' | 'speed'

export interface Mode {
  id: ModeId
  name: string
  code: string
  tagline: string
  description: string
  /** seconds; 0 means untimed (word goal only) */
  duration: number
  words: number
  difficulty: 1 | 2 | 3 | 4
  accent: string
  accent2: string
  bonus: number
  /** Zombie Survival: live typos that overwhelm the barricade. */
  breach?: number
}

export type RunOutcome = 'win' | 'loss' | 'survived' | 'overrun' | 'complete'

export interface RunResult {
  id: string
  mode: ModeId
  wpm: number
  raw: number
  accuracy: number
  consistency: number
  score: number
  correctChars: number
  totalChars: number
  wordsTyped: number
  durationMs: number
  maxCombo: number
  mistakes: Record<string, number>
  samples: number[]
  finishedAt: number
  completed: boolean
  /** How the run ended, in the language of the mode. */
  outcome?: RunOutcome
}

export interface Profile {
  name: string
  createdAt: number
  xp: number
  sound: boolean
  achievements: string[]
  best: Partial<Record<ModeId, number>>
  plays: Partial<Record<ModeId, number>>
  totalRuns: number
  totalChars: number
  totalTimeMs: number
}

export interface Achievement {
  id: string
  name: string
  description: string
  icon: string
  check: (ctx: AchievementContext) => boolean
}

export interface AchievementContext {
  run: RunResult
  profile: Profile
  streak: number
  bestWpm: number
  bestAccuracy: number
  modesPlayed: number
}
