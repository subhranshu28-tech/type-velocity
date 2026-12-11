/** Tiny WebAudio synth for typed feedback. No audio files, no network. */

let ctx: AudioContext | null = null
let enabled = true

export function setSoundEnabled(value: boolean): void {
  enabled = value
}

function audio(): AudioContext | null {
  if (!enabled) return null
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function blip(
  freq: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  slideTo?: number,
): void {
  const context = audio()
  if (!context) return
  try {
    const now = context.currentTime
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain).connect(context.destination)
    osc.start(now)
    osc.stop(now + duration + 0.02)
  } catch {
    /* audio is a nice-to-have */
  }
}

export function playKey(): void {
  blip(520 + Math.random() * 140, 0.045, 'triangle', 0.035)
}

export function playError(): void {
  blip(190, 0.09, 'sawtooth', 0.05, 120)
}

export function playFinish(): void {
  blip(523.25, 0.16, 'sine', 0.07)
  setTimeout(() => blip(659.25, 0.16, 'sine', 0.06), 110)
  setTimeout(() => blip(783.99, 0.28, 'sine', 0.07), 220)
}

export function playRecord(): void {
  playFinish()
  setTimeout(() => blip(1046.5, 0.4, 'sine', 0.06), 380)
}
