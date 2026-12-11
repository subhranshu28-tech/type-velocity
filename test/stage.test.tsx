import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { GameStage } from '../src/components/GameStage'
import type { ModeId } from '../src/types'

const base = {
  phase: 'running' as const,
  progress: 42,
  rivalProgress: 55,
  wordsDone: 17,
  wrong: 3,
  breach: 12,
  accuracy: 96.4,
}

function render(mode: ModeId) {
  return renderToStaticMarkup(<GameStage {...base} mode={mode} />)
}

describe('game stages', () => {
  it('renders the racer with both lanes and progress', () => {
    const html = render('racer')
    expect(html).toContain('race-lane lane-rival')
    expect(html).toContain('race-lane lane-you')
    expect(html).toContain('42%')
    expect(html).toContain('55%')
  })

  it('renders zombies with the barricade budget', () => {
    const html = render('zombie')
    expect(html).toContain('zombie-scene')
    expect(html).toContain('barricade')
    expect(html).toContain('>9<')
  })

  it('renders the shooter with asteroids and shield pips', () => {
    const html = render('shooter')
    expect(html).toContain('asteroid')
    expect(html).toContain('ship')
    expect(html).toContain('shield <b>2</b>/3')
  })

  it('renders the runner track', () => {
    const html = render('speed')
    expect(html).toContain('run-runner')
    expect(html).toContain('run-flag')
    expect(html).toContain('of the track')
  })
})
