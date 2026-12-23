import { ArrowLeft, ArrowRight, Satellite } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, type CSSProperties } from 'react'

import type { Achievement, Credential } from '../content'

export type SelectedSatellite =
  | { side: 'day'; item: Achievement }
  | { side: 'night'; item: Credential }

type SatelliteOverlayProps = {
  selected: SelectedSatellite
  index: number
  total: number
  onClose: () => void
  onStep: (direction: -1 | 1) => void
}

/**
 * Full-screen cinematic LEO Satellite Zoom-In HUD.
 * Same airy blur-free floating telemetry style as Planet-Zoom:
 * Earth's curved sunlit clouds or night city-lights + Aurora fill the scene.
 */
export function SatelliteOverlay({ selected, index, total, onClose, onStep }: SatelliteOverlayProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        onStep(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onStep(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, onStep])

  const isDay = selected.side === 'day'
  const accent = isDay ? selected.item.accent : '#7dd3fc'
  const isFlagship = isDay && selected.item.id === 'sih2025'
  const callsign = `${isFlagship ? 'STATION' : 'SAT'} ${String(index + 1).padStart(2, '0')} · ${
    isDay ? 'DAY ORBIT · ACHIEVEMENT' : 'NIGHT ORBIT · CERTIFICATION'
  }`

  return (
    <motion.div
      className="planet-zoom-hud"
      style={{ '--accent': accent } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sat-zoom-title"
    >
      <div className="planet-zoom-scrim" aria-hidden="true" />

      <div className="planet-zoom-top">
        <button type="button" className="planet-zoom-back" onClick={onClose}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Return to Earth Orbit</span>
          <kbd className="planet-zoom-kbd">ESC</kbd>
        </button>
      </div>

      <div className="planet-zoom-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${selected.side}-${selected.item.id}`}
            className="planet-zoom-copy"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="planet-zoom-eyebrow">
              <Satellite size={12} aria-hidden="true" />
              <span>{callsign}</span>
            </div>

            <h2 id="sat-zoom-title" className="planet-zoom-title">
              {selected.item.short}
            </h2>

            <p className="planet-zoom-tagline">{selected.item.title}</p>

            {isDay ? (
              <>
                <div className="planet-zoom-actions">
                  <span className="planet-zoom-status">
                    <i style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} aria-hidden="true" />
                    {isFlagship ? 'Flagship Orbital Station · ₹1,50,000' : selected.item.year}
                  </span>
                </div>
                <p className="planet-zoom-desc">{selected.item.description}</p>
                {isFlagship && (
                  <div className="planet-zoom-callout">
                    <b>Downlink Active · India / Pune</b>
                    <p>Telemetry beam locked onto MIT ADT University, Pune — SIH 2025 Hardware Edition Grand Finale.</p>
                  </div>
                )}
                <div className="planet-zoom-group">
                  <h3>Mission Log</h3>
                  <ul>
                    {selected.item.meta.map((row) => (
                      <li key={row.label}>
                        <i style={{ background: accent }} aria-hidden="true" />
                        <span>
                          <strong style={{ color: '#f5f7fa', fontWeight: 500 }}>{row.label}:</strong> {row.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <>
                <div className="planet-zoom-actions">
                  <span className="planet-zoom-status">
                    <i style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} aria-hidden="true" />
                    {selected.item.issuer} · {selected.item.year}
                  </span>
                </div>
                <p className="planet-zoom-desc">
                  Verified titanium optical-relay node in the nocturnal certification constellation, linked across Low Earth Orbit above the Aurora Borealis horizon.
                </p>
                <div className="planet-zoom-callout">
                  <b>Issuer & Credential Type</b>
                  <p>
                    {selected.item.issuer} — {selected.item.year}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <nav className="planet-zoom-bottom" aria-label="Navigate satellites">
        <button type="button" onClick={() => onStep(-1)}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>
            Previous<span className="zoom-nav-word"> Satellite</span>
          </span>
        </button>
        <span className="planet-zoom-counter">
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
        <button type="button" onClick={() => onStep(1)}>
          <span>
            Next<span className="zoom-nav-word"> Satellite</span>
          </span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </nav>
    </motion.div>
  )
}
