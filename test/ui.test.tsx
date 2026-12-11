// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import App from '../src/App'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(el, value)
}

let container: HTMLDivElement
let root: Root

beforeAll(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext
})

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function render() {
  await act(async () => {
    root.render(<App />)
  })
}

describe('app flow', () => {
  it('goes from login to dashboard to a finished run', async () => {
    await render()
    expect(container.textContent).toContain('TYPE')

    const input = container.querySelector<HTMLInputElement>('#pilot-name')!
    expect(input).toBeTruthy()
    await act(async () => {
      setNativeValue(input, 'Vega')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(input.value).toBe('Vega')

    const form = container.querySelector('form')!
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(container.textContent).toContain('Choose your drill')
    for (const mode of ['Typing Racer', 'Zombie Survival', 'Space Shooter', 'Speed Runner']) {
      expect(container.textContent).toContain(mode)
    }
    expect(container.textContent).toContain('Leaderboard')

    const modeCard = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Speed Runner'),
    )!
    await act(async () => {
      modeCard.click()
    })

    expect(container.querySelector('textarea.capture')).toBeTruthy()
    expect(container.textContent).toContain('Get ready')

    await act(async () => {
      vi.advanceTimersByTime(2500)
    })
    expect(container.textContent).toContain('Speed')

    const textarea = container.querySelector<HTMLTextAreaElement>('textarea.capture')!
    const firstWord = container.querySelector('.word')!.textContent ?? ''
    for (const ch of firstWord) {
      await act(async () => {
        setNativeValue(textarea, `\u200b${ch}`)
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    await act(async () => {
      vi.advanceTimersByTime(31_000)
    })

    expect(container.textContent).toContain('Speed curve')
    expect(container.textContent).toContain('Run complete')
    expect(container.textContent).toContain('wpm')

    const stored = JSON.parse(localStorage.getItem('type-velocity.profile.v1') ?? '{}')
    expect(stored.totalRuns).toBe(1)
    expect(stored.name).toBe('Vega')
    expect(localStorage.getItem('type-velocity.runs.v1')).toBeTruthy()
  })

  it('accepts typed characters through the hidden capture field', async () => {
    await render()
    const input = container.querySelector<HTMLInputElement>('#pilot-name')!
    await act(async () => {
      setNativeValue(input, 'Nova')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      container
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    const card = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Space Shooter'),
    )!
    await act(async () => {
      card.click()
    })
    await act(async () => {
      vi.advanceTimersByTime(2500)
    })

    const textarea = container.querySelector<HTMLTextAreaElement>('textarea.capture')!
    const firstWord = container.querySelector('.word')!.textContent ?? ''

    for (const ch of firstWord) {
      await act(async () => {
        setNativeValue(textarea, `\u200b${ch}`)
        textarea.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    const okChars = container.querySelectorAll('.ch.ok').length
    expect(okChars).toBe(firstWord.length)

    // Backspace removes the last correct character again.
    await act(async () => {
      setNativeValue(textarea, '')
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(container.querySelectorAll('.ch.ok').length).toBe(firstWord.length - 1)
  })
})
