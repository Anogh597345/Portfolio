import { motion } from 'motion/react'
import type { CSSProperties } from 'react'

import { EDUCATION, INDIA_LOCATIONS } from '../../content'
import { distanceFromKolkataKm, formatCoords } from '../../data/indiaLocations'

const PIN_COLOR: Record<string, string> = {
  home: '#ffb45c',
  university: '#7dd3fc',
  hackathon: '#ffd28f',
}

type IndiaSectionProps = {
  activeCity: string
  onSelectCity: (city: string) => void
  onHoverCity: (city: string | null) => void
}

/** Station 5: close-up oblique satellite view of India with interactive mission-log rows. */
export function IndiaSection({ activeCity, onSelectCity, onHoverCity }: IndiaSectionProps) {
  const activeStop = INDIA_LOCATIONS.find((stop) => stop.city === activeCity) ?? INDIA_LOCATIONS[0]!

  return (
    <motion.div
      className="section-content"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="section-head">
        <span className="eyebrow">Act 04 · India Map · Journey</span>
        <h2 className="section-title">
          <span>Made in India.</span>
          <br />
          <span className="accent">Built for the world.</span>
        </h2>
        <p className="section-copy">
          Coordinates spanning home, university, and national hackathon stages.
        </p>
      </div>

      <div className="india-route-list panel-scroll" role="listbox" aria-label="Personal journey coordinates across India">
        {INDIA_LOCATIONS.map((stop) => {
          const isActive = stop.city === activeStop.city
          const accent = PIN_COLOR[stop.type] ?? '#7dd3fc'
          const coords = formatCoords(stop.lat, stop.lng)
          const distKm = distanceFromKolkataKm(stop.lat, stop.lng)
          const primary = stop.events[0]
          const extra = Math.max(0, stop.events.length - 1)
          const labelLine = primary
            ? `${primary.name}${primary.monthYear ? ` · ${primary.monthYear}` : ''}${extra > 0 ? ` (+${extra} more)` : ''}`
            : stop.state
          const telemetry =
            stop.type === 'home'
              ? `${coords} · Origin anchor`
              : `${coords} · ${distKm.toLocaleString('en-IN')} km from Kolkata`

          return (
            <button
              key={stop.id}
              type="button"
              role="option"
              aria-selected={isActive}
              data-active={isActive}
              data-type={stop.type}
              className="india-row slate-row"
              style={{ '--accent': accent } as CSSProperties}
              onClick={() => onSelectCity(stop.city)}
              onMouseEnter={() => onHoverCity(stop.city)}
              onMouseLeave={() => onHoverCity(null)}
            >
              <span className="india-row-dot" aria-hidden="true" />
              <span className="india-row-body">
                <span className="india-row-head">
                  <b>{stop.city}</b>
                  <small className="india-row-type">{stop.type}</small>
                </span>
                <span className="india-row-label">{labelLine}</span>
                <span className="india-row-meta">{telemetry}</span>
              </span>
              <span className="india-row-arrow" aria-hidden="true">
                {isActive ? '◎' : '↗'}
              </span>
            </button>
          )
        })}
      </div>

      <div className="education-card slate-row">
        <div>
          <b>{EDUCATION.university}</b>
          <span>
            {EDUCATION.degree} {EDUCATION.branch} · {EDUCATION.years}
          </span>
        </div>
      </div>

      <div className="info-line">
        <span>
          {activeStop.events.map((ev) => `${ev.name} (${ev.role})`).join(' · ')}
        </span>
      </div>
    </motion.div>
  )
}
