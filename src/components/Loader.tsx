import { useEffect, useRef, useState } from 'react'

import { journeyState, triggerWarp } from '../three/journeyState'

type Phase = 'loading' | 'expanding' | 'leaving'

/**
 * Cinema-credit entry gate over the live 3D Orbital Sunrise scene inside the main
 * Three.js canvas: an orbital horizon ignites from 0% → 100% behind minimal typography.
 */
export function Loader({
  ready,
  onComplete,
  onEnter,
  onSkip,
}: {
  ready: boolean
  onComplete: () => void
  onEnter?: () => void
  onSkip?: () => void
}) {
  const [progress, setProgress] = useState(0)
  const [phase, setPhase] = useState<Phase>('loading')
  const [capped, setCapped] = useState(false)
  const readyRef = useRef(ready)
  const completeRef = useRef(onComplete)
  const enteredRef = useRef(false)
  const finishedRef = useRef(false)
  const timersRef = useRef<number[]>([])

  useEffect(() => {
    readyRef.current = ready
  }, [ready])

  useEffect(() => {
    completeRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    journeyState.bootMode = true
    journeyState.punchThrough = 0
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const minDuration = reduced ? 650 : 2400
    // Hold at 00% while the WebGL boot scene compiles, then drive the sunrise honestly.
    let start = 0
    let raf = 0
    let cappedOnce = false

    const tick = (now: number) => {
      if (!start) {
        if (journeyState.glReady) start = now
        else {
          raf = requestAnimationFrame(tick)
          return
        }
      }
      const elapsed = now - start
      const timeRatio = Math.min(1, elapsed / minDuration)
      const eased = 1 - Math.pow(1 - timeRatio, 3)
      if (!cappedOnce && elapsed > 9000) {
        cappedOnce = true
        setCapped(true)
      }
      const cap = readyRef.current || cappedOnce ? 1 : 0.92
      const next = Math.min(cap, eased)
      journeyState.loadProgress = next
      setProgress(next)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(
    () => () => {
      timersRef.current.forEach((id) => window.clearTimeout(id))
    },
    [],
  )

  const finish = () => {
    if (finishedRef.current) return
    finishedRef.current = true
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    journeyState.loadProgress = 1
    journeyState.bootMode = false
    journeyState.punchThrough = reduced ? 1 : 0.001
    if (!reduced) triggerWarp()
    setProgress(1)
    setPhase('expanding')
    timersRef.current.push(window.setTimeout(() => setPhase('leaving'), reduced ? 80 : 900))
    timersRef.current.push(window.setTimeout(() => completeRef.current(), reduced ? 240 : 1450))
  }

  const percent = Math.max(0, Math.min(100, Math.round(progress * 100)))
  const readyNow = (ready || capped) && progress >= 0.99
  const className = `loader is-live-3d${phase === 'expanding' || phase === 'leaving' ? ' is-expanding' : ''}${phase === 'leaving' ? ' is-leaving' : ''}`

  return (
    <div className={className} role="status" aria-live="polite" aria-label="Loading The Universe of Arunoday">
      <div className="loader-inner">
        <p className="loader-kicker">The Universe of Arunoday</p>
        <p className="loader-line">Every universe begins somewhere.</p>
        <div className="loader-counter" aria-hidden="true">
          <span className="loader-count">{String(percent).padStart(2, '0')}%</span>
          <span className="loader-hairline">
            <i style={{ width: `${percent}%` }} />
          </span>
          <span className="loader-count is-end">100%</span>
        </div>
      </div>
      <div className="loader-actions">
        <button
          type="button"
          className="loader-enter"
          data-ready={readyNow}
          disabled={!readyNow}
          onClick={() => {
            if (enteredRef.current) return
            enteredRef.current = true
            onEnter?.()
            finish()
          }}
        >
          Enter the Universe
        </button>
        <button
          type="button"
          className="loader-skip"
          onClick={() => {
            if (enteredRef.current) return
            enteredRef.current = true
            onSkip?.()
            finish()
          }}
        >
          Skip intro · enter quietly
        </button>
      </div>
    </div>
  )
}
