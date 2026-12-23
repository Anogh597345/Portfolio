import { Vector3 } from 'three'

import { clamp } from './journeyState'

export const EARTH_RADIUS = 3.2
export const EARTH_CENTER = new Vector3(0, 0, -250)
export const GALAXY_CENTER = new Vector3(0, 0, -78)
export const SOLAR_CENTER = new Vector3(0, 0, -162)
export const SKILL_CENTER = new Vector3(0, 0, -342)

// Rotation around Y that puts 80°E (the centre of India) on the +Z side.
export const EARTH_ROT = -Math.PI / 2 - (80 * Math.PI) / 180

const DEG = Math.PI / 180

/** Convert lat/lon to a position on the sphere before the Earth group rotation. */
export function latLonLocal(lat: number, lon: number, radius = EARTH_RADIUS) {
  const la = lat * DEG
  const lo = lon * DEG
  return new Vector3(radius * Math.cos(la) * Math.cos(lo), radius * Math.sin(la), -radius * Math.cos(la) * Math.sin(lo))
}

export function rotateY(v: Vector3, theta: number) {
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  return new Vector3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c)
}

/** A lat/lon point after the India-facing Earth rotation, relative to Earth's centre. */
export function latLonFacing(lat: number, lon: number, radius = EARTH_RADIUS) {
  return rotateY(latLonLocal(lat, lon, radius), EARTH_ROT)
}

export const INDIA_FOCUS = latLonFacing(22, 80, EARTH_RADIUS)
export const KOLKATA_FOCUS = latLonFacing(22.5726, 88.3639, EARTH_RADIUS)
export const KOLKATA_NORMAL = latLonFacing(22.5726, 88.3639, 1).normalize()

export type Pose = {
  pos: [number, number, number]
  look: [number, number, number]
  fov: number
}

const earth = (x: number, y: number, z: number): [number, number, number] => [EARTH_CENTER.x + x, EARTH_CENTER.y + y, EARTH_CENTER.z + z]

const kolkataTarget = earth(KOLKATA_FOCUS.x, KOLKATA_FOCUS.y, KOLKATA_FOCUS.z)
const skill = (x: number, y: number, z: number): [number, number, number] => [SKILL_CENTER.x + x, SKILL_CENTER.y + y, SKILL_CENTER.z + z]

/**
 * 9 camera poses for stations 0..8.
 * 0 origin · 1 about · 2 solar (8 planets) · 3 earth day (achievements)
 * 4 earth night (certifications) · 5 india map · 6 kolkata · 7 skill galaxy · 8 black hole → pitch-black contact
 */
export const POSES_DESKTOP: Pose[] = [
  { pos: [0, 0.15, 12.6], look: [0, 0, 0], fov: 42 },
  { pos: [-4.0, 16, -56], look: [-4.0, -2.0, -78], fov: 42 },
  { pos: [-10.0, 19.5, -109], look: [-8.5, -1.2, -162], fov: 45 },
  { pos: earth(-4.0, 1.0, 13.4), look: earth(-4.0, 0.1, 0), fov: 42 },
  { pos: earth(-4.0, 0.6, 13.0), look: earth(-4.0, 0.0, 0), fov: 42 },
  {
    // Oblique ~35° LEO satellite pass centered across India so Kolkata sits cleanly inside right viewport.
    pos: earth(-0.28, 0.82, 5.78),
    look: earth(-0.62, 1.30, 2.65),
    fov: 46,
  },
  {
    // Rooted in Kolkata: oblique view with Kolkata's glowing golden beacon framed squarely in right-center.
    pos: [kolkataTarget[0] + 0.05, kolkataTarget[1] - 0.18, kolkataTarget[2] + 2.55],
    look: [kolkataTarget[0] - 0.56, kolkataTarget[1] + 0.05, kolkataTarget[2] - 0.12],
    fov: 42,
  },
  { pos: skill(0, 0.35, 24.5), look: skill(0, 0, 0), fov: 44 },
  { pos: skill(0, 0.2, 13.2), look: skill(0, 0, 0), fov: 46 },
]

/** Narrow portrait screens (< 768px): horizontally centered, pulled back with wider FOV so scenes fit symmetrically above the lower copy sheet. */
export const POSES_MOBILE: Pose[] = [
  { pos: [0, 0.35, 22.0], look: [0, 0.25, -4.5], fov: 62 },
  { pos: [0, 34, -22], look: [0, -22, -78], fov: 66 },
  { pos: [0, 32, -76], look: [0, -24, -162], fov: 64 },
  { pos: earth(0, 1.2, 23.0), look: earth(0, -5.8, 0), fov: 58 },
  { pos: earth(0, 1.0, 22.6), look: earth(0, -5.6, 0), fov: 58 },
  {
    // Centered oblique view of India sitting cleanly in the upper ~45% of portrait screens.
    pos: earth(0, 1.15, 11.4),
    look: earth(0, -0.75, 2.9),
    fov: 58,
  },
  {
    // Rooted in Kolkata: glowing beacon centered in the upper ~45% above the mobile copy.
    pos: [kolkataTarget[0], kolkataTarget[1] + 0.15, kolkataTarget[2] + 7.4],
    look: [kolkataTarget[0], kolkataTarget[1] - 2.35, kolkataTarget[2]],
    fov: 56,
  },
  { pos: skill(0, 0.25, 25.0), look: skill(0, 0, 0), fov: 56 },
  { pos: skill(0, 0.15, 18.0), look: skill(0, 0, 0), fov: 54 },
]

/** Extra vertical arc during camera transitions (including orbital arc across Earth sunset terminator). */
export const CAMERA_ARCS = [2.2, 3.2, 3.4, 2.4, 1.4, 0.3, 3.2, 0.6]

const smooth = (t: number) => t * t * (3 - 2 * t)

export function samplePose(progress: number, mobile: boolean) {
  const poses = mobile ? POSES_MOBILE : POSES_DESKTOP
  const p = clamp(progress, 0, poses.length - 1)
  const i = Math.min(Math.floor(p), poses.length - 2)
  const raw = p - i
  const t = smooth(raw)
  const a = poses[i]!
  const b = poses[i + 1]!
  const arc = Math.sin(Math.PI * raw) * (CAMERA_ARCS[i] ?? 0)
  // Lateral orbital sweep during Day → Night terminator transition (3 → 4).
  const lateral = i === 3 ? Math.sin(Math.PI * raw) * (mobile ? 4.5 : 5.2) : 0
  return {
    pos: new Vector3(
      a.pos[0] + (b.pos[0] - a.pos[0]) * t + lateral,
      a.pos[1] + (b.pos[1] - a.pos[1]) * t + arc,
      a.pos[2] + (b.pos[2] - a.pos[2]) * t,
    ),
    look: new Vector3(a.look[0] + (b.look[0] - a.look[0]) * t, a.look[1] + (b.look[1] - a.look[1]) * t, a.look[2] + (b.look[2] - a.look[2]) * t),
    fov: a.fov + (b.fov - a.fov) * t,
  }
}
