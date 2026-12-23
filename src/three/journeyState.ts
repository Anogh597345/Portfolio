import type Lenis from 'lenis'

export type LivePlanetPose = {
  x: number
  y: number
  z: number
  radius: number
  hasRing: boolean
}

export type LiveSatellitePose = {
  x: number
  y: number
  z: number
  radius: number
  side: 'day' | 'night'
}

// Shared, mutable state for the scroll-driven 3D layer. Keeping this outside
// React avoids a re-render on every scroll frame.
export const journeyState = {
  target: 0,
  progress: 0,
  pointerX: 0,
  pointerY: 0,
  /** Damped pointer offset used for depth parallax in the backdrop. */
  parallaxX: 0,
  parallaxY: 0,
  reducedMotion: false,
  /** Live 3D orbital sunrise boot scene (true while loader gate is active). */
  bootMode: true,
  /** True after the WebGL renderer has created its context and can paint the boot scene. */
  glReady: false,
  loadProgress: 0,
  punchThrough: 0,
  /** 1 → 0 blend for the entry camera dive from the far side of the Multiverse. */
  intro: 0,
  /** 1 → 0 blend for the ~0.45s hyperspace warp jump between stations. */
  warp: 0,
  warpHook: null as (() => void) | null,
  /** Triggered when diving through Kolkata's golden beacon into Act 05 Skill Constellations. */
  flashHook: null as (() => void) | null,
  /** Currently inspected planet ID in Act 03 full-screen Planet-Zoom mode. */
  focusedPlanetId: null as string | null,
  /** Live world-space positions published by SolarSystem every frame. */
  planetPositions: {} as Record<string, LivePlanetPose>,
  /** Currently inspected LEO satellite key ("day:<id>" | "night:<id>"). */
  focusedSatelliteId: null as string | null,
  /** Live world-space positions published by EarthScene satellites every frame. */
  satellitePositions: {} as Record<string, LiveSatellitePose>,
  /** Active city locked on the India orbital map view (null = subcontinent overview). */
  focusedIndiaCity: null as string | null,
  /** Optional lowercase skill names highlighted by SYNERA Co-Pilot in the Skill Galaxy. */
  highlightedSkills: null as string[] | null,
  lenis: null as Lenis | null,
}

export const SECTION_VH = 160
// 0 origin · 1 about · 2 projects · 3 achievements (day) · 4 certifications (night)
// 5 india · 6 kolkata · 7 skills · 8 contact (black hole absorption → pitch-black reveal)
export const STATION_COUNT = 9
export const LAST_STATION = STATION_COUNT - 1

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function smoothstep(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function triggerWarp() {
  if (journeyState.reducedMotion) return
  journeyState.warp = 1
  journeyState.warpHook?.()
}

export function scrollToStation(station: number, instant = false) {
  const el = document.getElementById(`station-${station}`)
  if (!el) return
  if (!instant && Math.abs(station - journeyState.progress) > 0.65) {
    triggerWarp()
  }
  const top = el.getBoundingClientRect().top + window.scrollY
  const lenis = journeyState.lenis
  if (lenis && !instant && !journeyState.reducedMotion) {
    lenis.scrollTo(top, { duration: 1.45 })
    return
  }
  window.scrollTo({ top, behavior: instant || journeyState.reducedMotion ? 'auto' : 'smooth' })
}
