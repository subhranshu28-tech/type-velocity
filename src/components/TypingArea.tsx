import { Fragment, memo, useLayoutEffect, useRef } from 'react'
import type { WordSpan } from '../hooks/useTypingEngine'

interface WordProps {
  text: string
  status: string
  active: boolean
  caretIndex: number
}

const Caret = () => <span className="caret" />

const Word = memo(function Word({ text, status, active, caretIndex }: WordProps) {
  const chars = text.split('')
  return (
    <span className={`word${active ? ' is-active' : ''}`}>
      {caretIndex === 0 && active && <Caret />}
      {chars.map((ch, i) => {
        const s = status[i]
        return (
          <Fragment key={i}>
            <span className={s === 'c' ? 'ch ok' : s === 'w' ? 'ch bad' : 'ch'}>
              {ch}
            </span>
            {active && caretIndex === i + 1 && <Caret />}
          </Fragment>
        )
      })}
    </span>
  )
})

interface TypingAreaProps {
  words: WordSpan[]
  statuses: string
  currentWord: number
  caret: number
  focused: boolean
  dimmed: boolean
}

export function TypingArea({ words, statuses, currentWord, caret, focused, dimmed }: TypingAreaProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef<HTMLSpanElement>(null)
  const lastWordRef = useRef(currentWord)

  useLayoutEffect(() => {
    if (lastWordRef.current === currentWord) return
    lastWordRef.current = currentWord
    const box = boxRef.current
    const el = activeRef.current
    if (!box || !el) return
    // Keep whole lines aligned: the active line becomes the second visible one.
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 40
    const top =
      el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    const lineStart = Math.floor(top / lineHeight) * lineHeight
    box.scrollTop = Math.max(0, lineStart - lineHeight)
  }, [currentWord])

  return (
    <div className={`typing-box${dimmed ? ' is-dimmed' : ''}`}>
      <div className="typing-scroll" ref={boxRef}>
        <div className="typing-text">
          {words.map((w, i) => (
            <span
              className="word-wrap"
              key={w.start}
              ref={i === currentWord ? activeRef : undefined}
            >
              <Word
                text={w.text}
                status={statuses.slice(w.start, w.end)}
                active={i === currentWord}
                caretIndex={i === currentWord ? caret : -1}
              />
            </span>
          ))}
        </div>
      </div>
      {!focused && !dimmed && (
        <div className="focus-hint">
          <span className="focus-dot" />
          Tap here to type
        </div>
      )}
    </div>
  )
}
