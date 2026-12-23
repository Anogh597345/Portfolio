import { Command, FileText, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useState } from 'react'

import { NAV_ITEMS, STATIONS } from '../content'
import { scrollToStation } from '../three/journeyState'

function BrandMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="12" cy="12" rx="9.5" ry="3.8" fill="none" stroke="#7de3ff" strokeWidth="1.1" transform="rotate(-28 12 12)" />
      <ellipse cx="12" cy="12" rx="8.5" ry="3" fill="none" stroke="#9b7bff" strokeWidth="1" transform="rotate(38 12 12)" opacity="0.85" />
      <circle cx="12" cy="12" r="3.2" fill="#f4fbff" />
      <circle cx="19.4" cy="7.8" r="1.1" fill="#ffbf75" />
    </svg>
  )
}

const IST_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

/** Isolated leaf clock so ticking every second never re-renders the 3D scene or chrome. */
function KolkataTelemetry() {
  const [time, setTime] = useState(() => IST_FORMAT.format(new Date()))
  useEffect(() => {
    const id = window.setInterval(() => setTime(IST_FORMAT.format(new Date())), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <div className="hud-telemetry" aria-label="Kolkata local telemetry clock">
      <span className="pulse-dot" aria-hidden="true" />
      <span>KOLKATA · 22.57° N, 88.36° E · {time} IST</span>
    </div>
  )
}

type ChromeProps = {
  activeStation: number
  muted: boolean
  onToggleSound: () => void
  onOpenResume: () => void
  onOpenPalette: () => void
  onOpenSynera: () => void
}

/** Persistent minimal navigation, journey rail, Resume button, ⌘K hint, Ask SYNERA pill, telemetry HUD and sound toggle. */
export function SiteChrome({ activeStation, muted, onToggleSound, onOpenResume, onOpenPalette, onOpenSynera }: ChromeProps) {
  const activeNav =
    activeStation >= 3 && activeStation <= 6
      ? 'achievements'
      : (NAV_ITEMS.find((item) => item.station === activeStation)?.id ?? '')
  const go = (station: number) => scrollToStation(station)

  const navButtons = (mobile = false) =>
    NAV_ITEMS.map((item) => (
      <button
        key={item.id}
        type="button"
        className="nav-link"
        data-active={activeNav === item.id}
        aria-current={activeNav === item.id ? 'step' : undefined}
        onClick={() => go(item.station)}
      >
        {!mobile && <span className="nav-link-dot" aria-hidden="true" />}
        {item.label}
      </button>
    ))

  return (
    <>
      <div className="scroll-progress-bar" aria-hidden="true">
        <i />
      </div>

      <header className="site-header">
        <button type="button" className="brand" onClick={() => go(0)} aria-label="The Universe of Arunoday — back to the beginning">
          <span className="brand-mark">
            <BrandMark />
          </span>
          <span className="brand-text">
            <b>The Universe of Arunoday</b>
            <span>AI · Software · Curiosity</span>
          </span>
        </button>
        <div className="header-actions">
          <button
            type="button"
            className="sound-btn resume-btn"
            aria-label="Open Resume dossier (shortcut R)"
            onClick={onOpenResume}
          >
            <FileText size={13} aria-hidden="true" />
            <span className="sound-label">Resume</span>
            <kbd className="header-kbd">R</kbd>
          </button>
          <button
            type="button"
            className="sound-btn"
            data-on={!muted}
            aria-pressed={!muted}
            aria-label={muted ? 'Turn ambient sound on' : 'Mute ambient sound'}
            onClick={onToggleSound}
          >
            {muted ? <VolumeX size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
            <span className="sound-label">{muted ? 'Sound off' : 'Sound on'}</span>
            <span className="sound-wave" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </button>
        </div>
      </header>

      <nav className="nav-shell" aria-label="Portfolio sections">
        {navButtons()}
      </nav>

      <nav className="mobile-dock" aria-label="Portfolio sections">
        {navButtons(true)}
      </nav>

      <nav className="station-rail" aria-label="Journey stations">
        {STATIONS.map((station, index) => (
          <button
            key={station.id}
            type="button"
            className="rail-dot"
            data-active={activeStation === index}
            aria-label={`Go to station ${station.index}: ${station.scene}`}
            aria-current={activeStation === index ? 'step' : undefined}
            onClick={() => go(index)}
          >
            <span className="rail-tip">
              {station.index} · {station.scene}
            </span>
          </button>
        ))}
      </nav>

      <div className="hud-bottom-left">
        <button type="button" className="hud-cmd-pill hud-synera-pill" onClick={onOpenSynera} aria-label="Open SYNERA Ship AI Co-Pilot">
          <Sparkles size={11} aria-hidden="true" />
          <span>Ask SYNERA</span>
        </button>
        <button type="button" className="hud-cmd-pill" onClick={onOpenPalette} aria-label="Open command palette (Command+K or Ctrl+K)">
          <Command size={11} aria-hidden="true" />
          <span>K</span>
          <small>Command</small>
        </button>
      </div>

      <KolkataTelemetry />
    </>
  )
}
