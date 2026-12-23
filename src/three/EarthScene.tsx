import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  Object3D,
  Quaternion,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import type { Group, InstancedMesh, MeshBasicMaterial, Sprite } from 'three'
import type { CSSProperties } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Html, useTexture } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'

import { ACHIEVEMENTS, CREDENTIALS, INDIA_LOCATIONS, type Achievement, type Credential } from '../content'
import { distanceFromKolkataKm, formatCoords } from '../data/indiaLocations'
import { Nebula } from './Backdrop'
import { WORLD_VERTEX } from './glsl'
import { journeyState, smoothstep } from './journeyState'
import { EARTH_CENTER, EARTH_RADIUS, EARTH_ROT, latLonLocal } from './poses'
import {
  ACHIEVEMENT_POSITIONS,
  buildGlobeLines,
  CERTIFICATION_POSITIONS,
  KOLKATA_LOCAL,
  KOLKATA_NORMAL,
  PUNE_LOCAL,
  type IndiaGeo,
  type WestBengalDistrict,
} from './globeLines'
import { AuroraRibbon, FlagshipStation, GoldFoilSatellite, TitaniumRelaySatellite } from './Satellites'
import { getGlowTexture } from './textures'

const DAY_SUN = new Vector3(-0.56, 0.24, 0.79).normalize()
const NIGHT_SUN = new Vector3(0.42, 0.16, -0.89).normalize()
const INDIA_SUN = new Vector3(-0.78, 0.28, 0.56).normalize()
const INDIA_LOCAL = latLonLocal(19, 77, 1).normalize()
const UNIT_Z = new Vector3(0, 0, 1)

const CITY_LIGHTS: { lat: number; lon: number; size: number }[] = [
  { lat: 28.6139, lon: 77.209, size: 0.34 },
  { lat: 19.076, lon: 72.8777, size: 0.28 },
  { lat: 22.5726, lon: 88.3639, size: 0.42 },
  { lat: 12.9716, lon: 77.5946, size: 0.28 },
  { lat: 13.0827, lon: 80.2707, size: 0.24 },
  { lat: 17.385, lon: 78.4867, size: 0.24 },
  { lat: 30.7333, lon: 76.7794, size: 0.24 },
  { lat: 18.5204, lon: 73.8567, size: 0.23 },
  { lat: 26.8467, lon: 80.9462, size: 0.22 },
]

const EARTH_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform vec3 uSunDir;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 sun = normalize(uSunDir);
    float ndl = dot(n, sun);
    float light = smoothstep(-0.12, 0.22, ndl);
    vec3 day = texture2D(uDay, vUv).rgb;
    vec3 night = texture2D(uNight, vUv).rgb;

    vec2 texel = vec2(1.0 / 4096.0, 1.0 / 2048.0);
    float lc = dot(day, vec3(0.299, 0.587, 0.114));
    float lx = dot(texture2D(uDay, vUv + vec2(texel.x * 2.0, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
    float ly = dot(texture2D(uDay, vUv + vec2(0.0, texel.y * 2.0)).rgb, vec3(0.299, 0.587, 0.114));
    vec3 relief = normalize(vec3((lc - lx) * 3.8, (lc - ly) * 3.8, 1.0));
    float reliefLight = mix(0.72, 1.08, clamp(dot(relief, sun) * 0.5 + 0.5, 0.0, 1.0));

    vec3 lights = night * vec3(1.55, 1.12, 0.58) * 2.2 + vec3(0.004, 0.007, 0.018);
    vec3 dayLit = day * 1.14 * reliefLight + vec3(0.004, 0.008, 0.018);
    vec3 col = mix(lights, dayLit, light);

    float ocean = smoothstep(0.01, 0.16, day.b - day.r) * (1.0 - smoothstep(0.55, 0.8, lc));
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    float twilight = exp(-pow((ndl - 0.02) / 0.11, 2.0));
    col += vec3(1.0, 0.44, 0.14) * twilight * 0.28 * (1.0 - ocean * 0.35);

    float specTight = pow(max(dot(reflect(-sun, n), viewDir), 0.0), 64.0);
    float specBroad = pow(max(dot(reflect(-sun, n), viewDir), 0.0), 12.0);
    col += vec3(1.0, 0.94, 0.84) * (specTight * 0.85 + specBroad * 0.14) * ocean * light;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const CLOUD_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform vec2 uOffset;
  uniform vec3 uSunDir;
  uniform float uIndiaClear;
  uniform vec3 uIndiaDir;
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = m * p + 1.7;
      a *= 0.5;
    }
    return v;
  }
  float fbm2(vec2 p) {
    return 0.62 * noise(p) + 0.38 * noise(p * 2.07 + 1.7);
  }

  void main() {
    vec2 p = (vUv + uOffset + vec2(uTime * 0.0032, 0.0)) * vec2(16.0, 8.0);
    vec2 q = p + vec2(fbm2(p * 0.65 + 3.1), fbm2(p * 0.65 + 7.7)) * 1.35;
    float n = fbm(q);
    float cover = smoothstep(0.56, 0.84, n);
    cover *= smoothstep(0.03, 0.16, vUv.y) * smoothstep(0.97, 0.84, vUv.y);
    // Thin out clouds over the Indian subcontinent & Arabian coast during the close-up satellite view.
    float dIndia = dot(normalize(vWorldNormal), normalize(uIndiaDir));
    float indiaWindow = smoothstep(0.76, 0.94, dIndia) * uIndiaClear;
    cover *= mix(1.0, 0.06, indiaWindow);
    float lt = smoothstep(-0.18, 0.3, dot(normalize(vWorldNormal), normalize(uSunDir)));
    vec3 cloudCol = mix(vec3(0.018, 0.028, 0.068), vec3(0.96, 0.98, 1.0), lt);
    float alpha = cover * 0.42 * mix(0.28, 1.0, lt) * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(cloudCol, alpha);
  }
`

const ATMOSPHERE_RIM_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uSunDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 sun = normalize(uSunDir);
    float ndl = dot(n, sun);
    float rim = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.3);
    float lit = smoothstep(-0.38, 0.5, ndl);
    float twilight = exp(-pow((ndl - 0.02) / 0.18, 2.0));
    vec3 rayleigh = mix(vec3(0.16, 0.44, 1.0), vec3(0.5, 0.78, 1.0), rim);
    rayleigh = mix(rayleigh, vec3(1.0, 0.56, 0.24), twilight * 0.48);
    gl_FragColor = vec4(rayleigh * rim * (0.14 + 1.06 * lit) * 1.38, 1.0);
  }
`

const ATMOSPHERE_HALO_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uSunDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float facing = clamp(-dot(n, viewDir), 0.0, 1.0);
    float glow = pow(facing, 4.6);
    float lit = smoothstep(-0.45, 0.45, dot(n, normalize(uSunDir)));
    vec3 rayleigh = mix(vec3(0.14, 0.36, 0.96), vec3(0.46, 0.74, 1.0), facing);
    gl_FragColor = vec4(rayleigh * glow * (0.2 + 0.9 * lit) * 1.25, 1.0);
  }
`

const PIN_COLOR: Record<string, string> = {
  home: '#ffb45c',
  university: '#7dd3fc',
  hackathon: '#ffd28f',
}

/** Crisp minimal orbital lock reticle animated around the active Indian city pin. */
function CityReticle({ quaternion, color }: { quaternion: Quaternion; color: string }) {
  const outerRef = useRef<Group>(null)
  const pingRef = useRef<Mesh>(null)

  useFrame(({ clock }) => {
    const p = journeyState.progress
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const fade = smoothstep(4.45, 5.05, p) * (1 - smoothstep(6.2, 6.75, p))
    if (outerRef.current) {
      outerRef.current.rotation.z = t * 0.42
      const breathe = 1 + Math.sin(t * 2.1) * 0.05
      outerRef.current.scale.setScalar(breathe)
      outerRef.current.visible = fade > 0.02
      outerRef.current.traverse((child) => {
        if ((child as Mesh).isMesh) {
          const mat = (child as Mesh).material as MeshBasicMaterial
          mat.opacity = fade * 0.72
        }
      })
    }
    if (pingRef.current) {
      const phase = (t * 0.48) % 1
      pingRef.current.visible = fade > 0.02
      pingRef.current.scale.setScalar(0.7 + phase * 1.85)
      ;(pingRef.current.material as MeshBasicMaterial).opacity = fade * (1 - phase) * 0.56
    }
  })

  return (
    <group quaternion={quaternion}>
      <group position={[0, 0, 0.018]}>
        <group ref={outerRef}>
          <mesh>
            <ringGeometry args={[0.088, 0.094, 48]} />
            <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} side={2} />
          </mesh>
          {[0, 1, 2, 3].map((idx) => (
            <group key={idx} rotation={[0, 0, (idx * Math.PI) / 2]}>
              <mesh position={[0.128, 0, 0]}>
                <planeGeometry args={[0.038, 0.006]} />
                <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} side={2} />
              </mesh>
            </group>
          ))}
        </group>
        <mesh ref={pingRef}>
          <ringGeometry args={[0.056, 0.062, 48]} />
          <meshBasicMaterial color={color} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} side={2} />
        </mesh>
      </group>
    </group>
  )
}

function KolkataBeacon({ showLabel }: { showLabel: boolean }) {
  const rings = useRef<(Mesh | null)[]>([])
  const diveGlow = useRef<Mesh>(null)
  const glow = useMemo(getGlowTexture, [])
  const quaternion = useMemo(() => new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), KOLKATA_NORMAL.clone()), [])

  useFrame(({ clock }) => {
    const p = journeyState.progress
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    // Keep the larger pulsing beacon strictly on Station 6 (Kolkata closeup) so it never collides with Station 5's reticle.
    const visibility = smoothstep(5.48, 5.98, p) * (1 - smoothstep(6.58, 6.62, p))
    const diveBoost = journeyState.reducedMotion ? 0 : smoothstep(6.08, 6.55, p)
    rings.current.forEach((ring, index) => {
      if (!ring) return
      const phase = (t * 0.42 + index / 3) % 1
      ring.scale.setScalar(0.45 + phase * 3.0)
      ;(ring.material as MeshBasicMaterial).opacity = visibility * (1 - phase) * (0.72 * (1 - diveBoost * 0.65))
    })
    if (diveGlow.current) {
      const s = 0.38 + diveBoost * 2.1
      diveGlow.current.scale.set(s, s, 1)
      ;(diveGlow.current.material as MeshBasicMaterial).opacity = visibility * Math.min(1, 0.85 + diveBoost * 0.4)
      diveGlow.current.visible = visibility > 0.02
    }
  })

  return (
    <group position={KOLKATA_LOCAL} quaternion={quaternion}>
      <mesh visible={showLabel}>
        <sphereGeometry args={[0.036, 24, 24]} />
        <meshBasicMaterial color="#fff6e0" toneMapped={false} />
      </mesh>
      <mesh ref={diveGlow} position={[0, 0, 0.01]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={glow} color="#ffd38c" transparent opacity={0.85} depthWrite={false} blending={AdditiveBlending} toneMapped={false} side={2} />
      </mesh>
      {[0, 1, 2].map((index) => (
        <mesh key={index} ref={(node) => { rings.current[index] = node }}>
          <torusGeometry args={[0.075, 0.0042, 8, 56]} />
          <meshBasicMaterial color="#ffb45c" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      {showLabel && (
        <Html position={[0, 0.22, 0.12]} center zIndexRange={[46, 0]} style={{ pointerEvents: 'none' }}>
          <div className="location-label">
            <span>
              <b>Kolkata</b>
              <small>22.5726° N · 88.3639° E</small>
            </span>
          </div>
        </Html>
      )}
    </group>
  )
}

function DaySatelliteNode({
  index,
  achievement,
  basePosition,
  interactive,
  onSelect,
}: {
  index: number
  achievement: Achievement
  basePosition: [number, number, number]
  interactive: boolean
  onSelect: (achievement: Achievement) => void
}) {
  const ref = useRef<Group>(null)
  const worldPos = useMemo(() => new Vector3(), [])
  const [hovered, setHovered] = useState(false)
  const isFlagship = achievement.id === 'sih2025'
  const satKey = `day:${achievement.id}`

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const bob = Math.sin(t * 0.75 + index * 1.3) * 0.07
    const driftX = Math.cos(t * 0.14 + index * 1.1) * 0.13
    const driftZ = Math.sin(t * 0.12 + index * 0.7) * 0.1
    ref.current.position.set(basePosition[0] + driftX, basePosition[1] + bob, basePosition[2] + driftZ)
    ref.current.rotation.y = Math.sin(t * 0.24 + index) * 0.25 + (isFlagship ? 0.35 : 0.15)
    ref.current.rotation.z = Math.cos(t * 0.18 + index * 0.8) * 0.08
    ref.current.getWorldPosition(worldPos)
    journeyState.satellitePositions[satKey] = {
      x: worldPos.x,
      y: worldPos.y,
      z: worldPos.z,
      radius: isFlagship ? 0.92 : 0.5,
      side: 'day',
    }
  })

  const focused = journeyState.focusedSatelliteId === satKey

  return (
    <group ref={ref} position={basePosition}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          if (interactive) onSelect(achievement)
        }}
        onPointerOver={(event) => {
          if (!interactive) return
          event.stopPropagation()
          setHovered(true)
          document.documentElement.classList.add('is-hovering-3d')
        }}
        onPointerOut={() => {
          setHovered(false)
          document.documentElement.classList.remove('is-hovering-3d')
        }}
      >
        <sphereGeometry args={[isFlagship ? 0.82 : 0.56, 16, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {isFlagship ? <FlagshipStation hovered={hovered} /> : <GoldFoilSatellite hovered={hovered} />}
      {interactive && !focused && (hovered || isFlagship) && (
        <Html position={[0, isFlagship ? -0.58 : -0.44, 0]} center zIndexRange={[44, 0]} style={{ pointerEvents: 'none' }}>
          <button
            type="button"
            className="constellation-label"
            data-hover={hovered}
            style={{ '--accent': achievement.accent } as CSSProperties}
          >
            <b>{isFlagship ? 'FLAGSHIP' : achievement.year}</b>
            {achievement.short}
          </button>
        </Html>
      )}
    </group>
  )
}

function NightSatelliteNode({
  index,
  credential,
  basePosition,
  interactive,
  onSelect,
}: {
  index: number
  credential: Credential
  basePosition: [number, number, number]
  interactive: boolean
  onSelect: (credential: Credential) => void
}) {
  const ref = useRef<Group>(null)
  const worldPos = useMemo(() => new Vector3(), [])
  const [hovered, setHovered] = useState(false)
  const satKey = `night:${credential.id}`

  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const bob = Math.sin(t * 0.7 + index * 1.1) * 0.07
    const driftX = Math.cos(t * 0.13 + index * 0.9) * 0.12
    const driftZ = Math.sin(t * 0.11 + index * 0.8) * 0.1
    ref.current.position.set(basePosition[0] + driftX, basePosition[1] + bob, basePosition[2] + driftZ)
    ref.current.rotation.y = Math.cos(t * 0.22 + index * 0.9) * 0.28
    ref.current.rotation.x = 0.18 + Math.sin(t * 0.16 + index) * 0.06
    ref.current.getWorldPosition(worldPos)
    journeyState.satellitePositions[satKey] = {
      x: worldPos.x,
      y: worldPos.y,
      z: worldPos.z,
      radius: 0.5,
      side: 'night',
    }
  })

  const focused = journeyState.focusedSatelliteId === satKey

  return (
    <group ref={ref} position={basePosition}>
      <mesh
        onClick={(event) => {
          event.stopPropagation()
          if (interactive) onSelect(credential)
        }}
        onPointerOver={(event) => {
          if (!interactive) return
          event.stopPropagation()
          setHovered(true)
          document.documentElement.classList.add('is-hovering-3d')
        }}
        onPointerOut={() => {
          setHovered(false)
          document.documentElement.classList.remove('is-hovering-3d')
        }}
      >
        <sphereGeometry args={[0.56, 16, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <TitaniumRelaySatellite hovered={hovered} />
      {/* Hover-only callsigns guarantee zero overlap with navbar or right viewport edge. */}
      {interactive && hovered && !focused && (
        <Html position={[0, -0.42, 0]} center zIndexRange={[44, 0]} style={{ pointerEvents: 'none' }}>
          <div className="constellation-label is-night" data-hover="true" style={{ '--accent': '#7dd3fc' } as CSSProperties}>
            <b>{String(index + 1).padStart(2, '0')}</b>
            {credential.short}
          </div>
        </Html>
      )}
    </group>
  )
}

function DayConstellation({
  interactive,
  earthGroup,
  onSelect,
}: {
  interactive: boolean
  earthGroup: React.RefObject<Group | null>
  onSelect: (achievement: Achievement) => void
}) {
  const { size } = useThree()
  const narrow = size.width < 768
  const beamRef = useRef<Line>(null)
  const tmpPune = useMemo(() => new Vector3(), [])
  const tmpSat = useMemo(() => new Vector3(...ACHIEVEMENT_POSITIONS[0]!), [])

  const orbitRings = useMemo(
    () =>
      [
        { r: 4.15, tilt: [1.18, 0.22, 0.1] as [number, number, number] },
        { r: 4.55, tilt: [1.34, -0.25, 0.28] as [number, number, number] },
      ],
    [],
  )

  const beamGeo = useMemo(
    () => new BufferGeometry().setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)),
    [],
  )

  const beamLine = useMemo(() => {
    const mat = new LineBasicMaterial({
      color: '#ffca72',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
    return new Line(beamGeo, mat)
  }, [beamGeo])

  useFrame(() => {
    if (!earthGroup.current) return
    tmpPune.copy(PUNE_LOCAL).applyQuaternion(earthGroup.current.quaternion)
    const satPose = journeyState.satellitePositions['day:sih2025']
    if (satPose) {
      tmpSat.set(satPose.x - EARTH_CENTER.x, satPose.y - EARTH_CENTER.y, satPose.z - EARTH_CENTER.z)
    } else {
      tmpSat.set(...ACHIEVEMENT_POSITIONS[0]!)
    }
    const attr = beamGeo.getAttribute('position') as Float32BufferAttribute
    attr.setXYZ(0, tmpSat.x, tmpSat.y - 0.14, tmpSat.z)
    attr.setXYZ(1, tmpPune.x, tmpPune.y, tmpPune.z)
    attr.needsUpdate = true
  })

  return (
    <group scale={[narrow ? 0.56 : 1, narrow ? 0.78 : 1, 1]}>
      {orbitRings.map((ring, idx) => (
        <mesh key={idx} rotation={ring.tilt}>
          <ringGeometry args={[ring.r - 0.008, ring.r + 0.008, 160]} />
          <meshBasicMaterial color="#ffd28a" transparent opacity={0.14} side={2} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      <primitive ref={beamRef} object={beamLine} />
      {ACHIEVEMENTS.map((achievement, index) => {
        const position = ACHIEVEMENT_POSITIONS[index]
        if (!position) return null
        return (
          <DaySatelliteNode
            key={achievement.id}
            index={index}
            achievement={achievement}
            basePosition={position}
            interactive={interactive}
            onSelect={onSelect}
          />
        )
      })}
    </group>
  )
}

function NightConstellation({
  interactive,
  onSelect,
}: {
  interactive: boolean
  onSelect: (credential: Credential) => void
}) {
  const { size } = useThree()
  const narrow = size.width < 768
  const connections = useMemo(() => {
    const points: number[] = []
    for (let i = 0; i < CERTIFICATION_POSITIONS.length; i++) {
      const a = CERTIFICATION_POSITIONS[i]!
      const b = CERTIFICATION_POSITIONS[(i + 1) % CERTIFICATION_POSITIONS.length]!
      points.push(...a, ...b)
    }
    return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
  }, [])

  return (
    <group scale={[narrow ? 0.56 : 1, narrow ? 0.78 : 1, 1]}>
      <lineSegments geometry={connections}>
        <lineBasicMaterial color="#7dd3fc" transparent opacity={0.22} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </lineSegments>
      {CREDENTIALS.map((credential, index) => {
        const position = CERTIFICATION_POSITIONS[index]
        if (!position) return null
        return (
          <NightSatelliteNode
            key={credential.id}
            index={index}
            credential={credential}
            basePosition={position}
            interactive={interactive}
            onSelect={onSelect}
          />
        )
      })}
    </group>
  )
}

type EarthSceneProps = {
  activeStation: number
  panelOpen: boolean
  activeIndiaCity: string
  hoveredIndiaCity: string | null
  onReady: () => void
  onSelectAchievement: (achievement: Achievement) => void
  onSelectCredential: (credential: Credential) => void
  onSelectIndiaCity: (city: string) => void
  onHoverIndiaCity: (city: string | null) => void
}

/**
 * Stations 3–6:
 * 3 · Earth Day Side (6 Gold-Foil Satellites + SIH 2025 Flagship Orbital Station beamed to India/Pune)
 * 4 · Earth Night Side (8 Titanium Optical-Relay Satellites + Aurora Borealis horizon ribbon)
 * 5 · India Map Zoom (oblique LEO satellite view with animated flight arcs & lock reticle)
 * 6 · Kolkata Beacon
 */
export function EarthScene({
  activeStation,
  panelOpen,
  activeIndiaCity,
  hoveredIndiaCity,
  onReady,
  onSelectAchievement,
  onSelectCredential,
  onSelectIndiaCity,
  onHoverIndiaCity,
}: EarthSceneProps) {
  const { gl, size } = useThree()
  const narrow = size.width < 768
  const textures = useTexture({
    day: '/textures/earth-day.jpg',
    night: '/textures/earth-night.jpg',
  })
  // drei returns a fresh keyed object on every render, but the texture instances
  // themselves are stable. Depend on those so the GPU upload never re-runs on a
  // station change (re-uploading the 4096x2048 day map costs ~100 ms per frame).
  const dayTexture = textures.day
  const nightTexture = textures.night
  const earthGroup = useRef<Group>(null)
  const cloudRef = useRef<Mesh>(null)
  const cloudRef2 = useRef<Mesh>(null)
  const cityRefs = useRef<(Sprite | null)[]>([])
  const pinCoreInst = useRef<InstancedMesh>(null)
  const pinGlowInst = useRef<InstancedMesh>(null)
  const pinHitInst = useRef<InstancedMesh>(null)
  const arcPulseInst = useRef<InstancedMesh>(null)
  const arcTrailInst = useRef<InstancedMesh>(null)
  const auroraRef = useRef(0)
  const [auroraOpacity, setAuroraOpacity] = useState(0)
  const glow = useMemo(getGlowTexture, [])
  const [indiaGeo, setIndiaGeo] = useState<IndiaGeo | null>(null)
  const [wbData, setWbData] = useState<WestBengalDistrict[] | null>(null)

  const liveSun = useMemo(() => DAY_SUN.clone(), [])
  const tmpDir = useMemo(() => new Vector3(), [])
  const tmpIndiaDir = useMemo(() => new Vector3(0, 0, 1), [])
  const tmpArcPos = useMemo(() => new Vector3(), [])
  const tmpObj = useMemo(() => new Object3D(), [])
  const tmpCol = useMemo(() => new Color(), [])
  const cityLights = useMemo(
    () =>
      CITY_LIGHTS.map((city) => ({
        ...city,
        local: latLonLocal(city.lat, city.lon, EARTH_RADIUS * 1.008),
        normal: latLonLocal(city.lat, city.lon, 1),
      })),
    [],
  )
  const indiaPins = useMemo(
    () =>
      INDIA_LOCATIONS.map((loc) => {
        const normal = latLonLocal(loc.lat, loc.lng, 1).normalize()
        const coords = formatCoords(loc.lat, loc.lng)
        const distKm = distanceFromKolkataKm(loc.lat, loc.lng)
        const title =
          loc.type === 'home'
            ? `${loc.city.toUpperCase()} · ${coords}`
            : `${loc.city.toUpperCase()} · ${distKm.toLocaleString('en-IN')} KM`
        const subtitle =
          loc.type === 'home' ? `HOME · ${loc.state.toUpperCase()}` : `${coords} · ${loc.type.toUpperCase()}`
        return {
          ...loc,
          normal,
          quaternion: new Quaternion().setFromUnitVectors(UNIT_Z, normal),
          local: latLonLocal(loc.lat, loc.lng, EARTH_RADIUS + 0.026),
          calloutTitle: title,
          calloutSub: subtitle,
        }
      }),
    [],
  )

  useEffect(() => {
    dayTexture.colorSpace = SRGBColorSpace
    nightTexture.colorSpace = SRGBColorSpace
    const maxAniso = gl.capabilities.getMaxAnisotropy()
    dayTexture.anisotropy = Math.min(16, maxAniso)
    nightTexture.anisotropy = Math.min(16, maxAniso)
    dayTexture.needsUpdate = true
    nightTexture.needsUpdate = true
    onReady()
  }, [dayTexture, nightTexture, gl, onReady])

  useEffect(() => {
    let alive = true
    Promise.all([
      fetch('/data/india.json').then((res) => res.json() as Promise<IndiaGeo>),
      fetch('/data/west-bengal.json').then((res) => res.json() as Promise<WestBengalDistrict[]>),
    ])
      .then(([india, wb]) => {
        if (!alive) return
        setIndiaGeo(india)
        setWbData(wb)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const lines = useMemo(() => (indiaGeo && wbData ? buildGlobeLines(indiaGeo, wbData) : null), [indiaGeo, wbData])

  const earthUniforms = useMemo(
    () => ({
      uDay: { value: dayTexture },
      uNight: { value: nightTexture },
      uSunDir: { value: liveSun },
    }),
    [dayTexture, nightTexture, liveSun],
  )
  const atmosphereUniforms = useMemo(() => ({ uSunDir: { value: liveSun } }), [liveSun])
  const cloudUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uOffset: { value: new Vector2(0, 0) },
      uSunDir: { value: liveSun },
      uIndiaClear: { value: 0 },
      uIndiaDir: { value: new Vector3(0, 0.37, 0.93) },
    }),
    [liveSun],
  )
  const cloudUniforms2 = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0.55 },
      uOffset: { value: new Vector2(0.43, 0.17) },
      uSunDir: { value: liveSun },
      uIndiaClear: { value: 0 },
      uIndiaDir: { value: new Vector3(0, 0.37, 0.93) },
    }),
    [liveSun],
  )

  useFrame(({ clock }) => {
    const p = journeyState.progress
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime

    const toNight = smoothstep(3.1, 3.9, p)
    const toIndia = smoothstep(4.15, 4.95, p)
    const nextAurora = smoothstep(3.45, 3.95, p) * (1 - smoothstep(4.2, 4.68, p)) * 0.62
    if (Math.abs(nextAurora - auroraRef.current) > 0.02) {
      auroraRef.current = nextAurora
      setAuroraOpacity(nextAurora)
    }

    if (toIndia < 0.001) {
      const ang = toNight * Math.PI
      liveSun.copy(DAY_SUN).lerp(NIGHT_SUN, toNight)
      liveSun.x -= Math.sin(ang) * 0.72
      liveSun.normalize()
    } else {
      liveSun.copy(NIGHT_SUN).lerp(INDIA_SUN, toIndia).normalize()
    }

    if (earthGroup.current) {
      const dayRot = EARTH_ROT - 0.12
      const nightRot = EARTH_ROT + Math.PI * 0.96
      const rot = MathUtils.lerp(MathUtils.lerp(dayRot, nightRot, toNight), EARTH_ROT, toIndia)
      const sway = (1 - smoothstep(4.2, 4.9, p)) * Math.sin(t * 0.1) * 0.03
      earthGroup.current.rotation.y = rot + sway
    }

    cloudUniforms.uTime.value = t
    cloudUniforms2.uTime.value = t
    const indiaClear = smoothstep(4.25, 4.95, p) * (1 - smoothstep(6.55, 6.95, p))
    cloudUniforms.uIndiaClear.value = indiaClear
    cloudUniforms2.uIndiaClear.value = indiaClear
    if (cloudRef.current) cloudRef.current.rotation.y = t * 0.013
    if (cloudRef2.current) cloudRef2.current.rotation.y = t * 0.021

    const indiaFade = smoothstep(4.45, 5.05, p) * (1 - smoothstep(6.6, 7.0, p))
    const earth = earthGroup.current
    if (earth) {
      tmpIndiaDir.copy(INDIA_LOCAL).applyQuaternion(earth.quaternion)
      cloudUniforms.uIndiaDir.value.copy(tmpIndiaDir)
      cloudUniforms2.uIndiaDir.value.copy(tmpIndiaDir)
      cityLights.forEach((city, index) => {
        const sprite = cityRefs.current[index]
        if (!sprite) return
        tmpDir.copy(city.normal).applyQuaternion(earth.quaternion)
        const night = smoothstep(0.24, -0.14, tmpDir.dot(liveSun))
        const flicker = 0.88 + 0.12 * Math.sin(t * 1.4 + index * 2.1)
        // Keep city glow sprites strictly on the night hemisphere so they never clip as hazy patches on sunlit India.
        sprite.material.opacity = night * flicker * 0.92
        const s = city.size * (0.9 + 0.35 * night)
        sprite.scale.set(s, s, 1)
      })
    }

    if (pinCoreInst.current && pinGlowInst.current && pinHitInst.current) {
      const showPins = indiaFade > 0.02
      pinCoreInst.current.visible = showPins
      pinGlowInst.current.visible = showPins
      pinHitInst.current.visible = showPins
      if (showPins) {
        ;(pinCoreInst.current.material as MeshBasicMaterial).opacity = indiaFade
        ;(pinGlowInst.current.material as MeshBasicMaterial).opacity = indiaFade * 0.78
      }
    }

    if (!lines) return
    const wbFade = smoothstep(5.35, 5.95, p) * (1 - smoothstep(6.55, 6.62, p))
    const arcFade = smoothstep(4.55, 5.08, p) * (1 - smoothstep(6.48, 6.62, p))
    ;(lines.india.material as LineBasicMaterial).opacity = indiaFade * 0.95
    ;(lines.wb.material as LineBasicMaterial).opacity = wbFade * 0.9
    ;(lines.arcLines.material as LineBasicMaterial).opacity = arcFade * 0.84

    if (arcPulseInst.current && arcTrailInst.current) {
      const showArc = arcFade > 0.02 && lines.arcs.length > 0
      arcPulseInst.current.visible = showArc
      arcTrailInst.current.visible = showArc
      if (showArc) {
        ;(arcPulseInst.current.material as MeshBasicMaterial).opacity = arcFade
        ;(arcTrailInst.current.material as MeshBasicMaterial).opacity = arcFade * 0.56
        lines.arcs.forEach((arc, index) => {
          const speed = 0.34
          const offset = (index / Math.max(1, lines.arcs.length)) * 0.88
          const phase = (t * speed + offset) % 1
          const edge = smoothstep(0, 0.08, phase) * smoothstep(1, 0.92, phase)
          arc.curve.getPoint(phase, tmpArcPos)
          tmpObj.position.copy(tmpArcPos)
          tmpObj.quaternion.identity()
          const s = (arc.city === activeIndiaCity ? 1.25 : 0.9) * edge
          tmpObj.scale.setScalar(Math.max(0.001, s))
          tmpObj.updateMatrix()
          arcPulseInst.current!.setMatrixAt(index, tmpObj.matrix)
          tmpCol.set(arc.color)
          arcPulseInst.current!.setColorAt(index, tmpCol)

          const tPhase = (phase - 0.055 + 1) % 1
          const tEdge = smoothstep(0, 0.1, tPhase) * smoothstep(1, 0.9, tPhase)
          arc.curve.getPoint(tPhase, tmpArcPos)
          tmpObj.position.copy(tmpArcPos)
          tmpObj.scale.setScalar(Math.max(0.001, tEdge))
          tmpObj.updateMatrix()
          arcTrailInst.current!.setMatrixAt(index, tmpObj.matrix)
          arcTrailInst.current!.setColorAt(index, tmpCol)
        })
        arcPulseInst.current.instanceMatrix.needsUpdate = true
        if (arcPulseInst.current.instanceColor) arcPulseInst.current.instanceColor.needsUpdate = true
        arcTrailInst.current.instanceMatrix.needsUpdate = true
        if (arcTrailInst.current.instanceColor) arcTrailInst.current.instanceColor.needsUpdate = true
      }
    }
  })

  // Populate static instanced transforms & colors whenever active city or pin list changes.
  useEffect(() => {
    if (!pinCoreInst.current || !pinGlowInst.current || !pinHitInst.current) return
    indiaPins.forEach((loc, index) => {
      const isActive = loc.city === activeIndiaCity
      const pinColor = PIN_COLOR[loc.type] ?? '#7dd3fc'
      tmpCol.set(pinColor)

      tmpObj.position.copy(loc.local)
      tmpObj.quaternion.identity()
      const coreScale = loc.type === 'home' ? 1.2 : isActive ? 1.15 : 0.85
      tmpObj.scale.setScalar(coreScale)
      tmpObj.updateMatrix()
      pinCoreInst.current!.setMatrixAt(index, tmpObj.matrix)
      pinCoreInst.current!.setColorAt(index, tmpCol)

      tmpObj.position.copy(loc.local)
      tmpObj.quaternion.copy(loc.quaternion)
      tmpObj.scale.setScalar(1)
      tmpObj.updateMatrix()
      pinHitInst.current!.setMatrixAt(index, tmpObj.matrix)

      // Offset surface-aligned glow slightly above the pin base so it never clips into Earth at oblique angles.
      tmpObj.position.copy(loc.local).addScaledVector(loc.normal, 0.008)
      tmpObj.quaternion.copy(loc.quaternion)
      tmpObj.scale.setScalar(isActive ? 0.22 : 0.14)
      tmpObj.updateMatrix()
      pinGlowInst.current!.setMatrixAt(index, tmpObj.matrix)
      pinGlowInst.current!.setColorAt(index, tmpCol)
    })
    pinCoreInst.current.instanceMatrix.needsUpdate = true
    if (pinCoreInst.current.instanceColor) pinCoreInst.current.instanceColor.needsUpdate = true
    pinGlowInst.current.instanceMatrix.needsUpdate = true
    if (pinGlowInst.current.instanceColor) pinGlowInst.current.instanceColor.needsUpdate = true
    pinHitInst.current.instanceMatrix.needsUpdate = true
  }, [activeIndiaCity, indiaPins, tmpCol, tmpObj])

  const showIndiaPins = activeStation === 5 && !panelOpen
  const calloutCity = hoveredIndiaCity ?? activeIndiaCity
  const activeLoc = indiaPins.find((loc) => loc.city === activeIndiaCity) ?? null
  const calloutLoc = showIndiaPins ? indiaPins.find((loc) => loc.city === calloutCity) ?? null : null
  const dayActive = activeStation === 3 || journeyState.focusedSatelliteId?.startsWith('day:')
  const nightActive = activeStation === 4 || journeyState.focusedSatelliteId?.startsWith('night:')

  return (
    <group position={EARTH_CENTER}>
      {/* Dedicated orbital sunlight & cool earthshine fill so gold-foil & titanium satellites gleam crisply */}
      <directionalLight position={[-12, 8, 16]} intensity={2.4} color="#fff5e4" />
      <directionalLight position={[10, -4, 8]} intensity={0.95} color="#8ac8ff" />

      <Nebula position={[0, 4, -58]} width={132} height={74} colorA="#0f2448" colorB="#3f69a8" colorC="#d19a60" opacity={0.34} twist={0.03} />

      <group ref={earthGroup}>
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS, 128, 128]} />
          <shaderMaterial uniforms={earthUniforms} vertexShader={WORLD_VERTEX} fragmentShader={EARTH_FRAGMENT} />
        </mesh>

        <mesh ref={cloudRef}>
          <sphereGeometry args={[EARTH_RADIUS * 1.012, 96, 96]} />
          <shaderMaterial
            uniforms={cloudUniforms}
            vertexShader={WORLD_VERTEX}
            fragmentShader={CLOUD_FRAGMENT}
            transparent
            depthWrite={false}
          />
        </mesh>
        <mesh ref={cloudRef2}>
          <sphereGeometry args={[EARTH_RADIUS * 1.028, 64, 64]} />
          <shaderMaterial
            uniforms={cloudUniforms2}
            vertexShader={WORLD_VERTEX}
            fragmentShader={CLOUD_FRAGMENT}
            transparent
            depthWrite={false}
          />
        </mesh>

        {lines && (
          <>
            <primitive object={lines.india} />
            <primitive object={lines.wb} />
            <primitive object={lines.arcLines} />
            {lines.arcs.length > 0 && (
              <>
                <instancedMesh ref={arcPulseInst} args={[undefined, undefined, lines.arcs.length]} visible={false} renderOrder={4}>
                  <sphereGeometry args={[0.022, 10, 10]} />
                  <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
                </instancedMesh>
                <instancedMesh ref={arcTrailInst} args={[undefined, undefined, lines.arcs.length]} visible={false} renderOrder={4}>
                  <sphereGeometry args={[0.011, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
                </instancedMesh>
              </>
            )}
          </>
        )}

        {/* Single-draw-call instanced city pins, surface-aligned glows & hit spheres (scales smoothly to 25+ cities) */}
        <instancedMesh ref={pinCoreInst} args={[undefined, undefined, indiaPins.length]} visible={false} renderOrder={4}>
          <sphereGeometry args={[0.022, 12, 12]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} toneMapped={false} />
        </instancedMesh>
        <instancedMesh ref={pinGlowInst} args={[undefined, undefined, indiaPins.length]} visible={false} renderOrder={3}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={glow} color="#ffffff" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} side={2} />
        </instancedMesh>
        <instancedMesh
          ref={pinHitInst}
          args={[undefined, undefined, indiaPins.length]}
          visible={false}
          onClick={(event) => {
            if (!showIndiaPins || event.instanceId === undefined) return
            const loc = indiaPins[event.instanceId]
            if (loc) {
              event.stopPropagation()
              onSelectIndiaCity(loc.city)
            }
          }}
          onPointerOver={(event) => {
            if (!showIndiaPins || event.instanceId === undefined) return
            const loc = indiaPins[event.instanceId]
            if (loc) {
              event.stopPropagation()
              onHoverIndiaCity(loc.city)
              document.documentElement.classList.add('is-hovering-3d')
            }
          }}
          onPointerOut={() => {
            onHoverIndiaCity(null)
            document.documentElement.classList.remove('is-hovering-3d')
          }}
        >
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </instancedMesh>

        {activeLoc && (
          <group position={activeLoc.local}>
            <CityReticle quaternion={activeLoc.quaternion} color={PIN_COLOR[activeLoc.type] ?? '#7dd3fc'} />
          </group>
        )}

        {/* On phones the mission card would collide with the section copy; the journey rows carry the same data. */}
        {calloutLoc && !narrow && (
          <group position={calloutLoc.local}>
            <Html
              position={[calloutLoc.normal.x * 0.16, calloutLoc.normal.y * 0.16 + 0.08, calloutLoc.normal.z * 0.16]}
              center
              zIndexRange={[45, 0]}
              style={{ pointerEvents: 'none' }}
            >
              <div className="india-pin-card" style={{ '--accent': PIN_COLOR[calloutLoc.type] ?? '#7dd3fc' } as CSSProperties}>
                <div className="india-pin-card-head">
                  <b>{calloutLoc.calloutTitle}</b>
                  <span>{calloutLoc.calloutSub}</span>
                </div>
                <ul className="india-pin-events">
                  {calloutLoc.events.map((ev) => (
                    <li key={`${calloutLoc.id}-${ev.name}`}>
                      <strong>{ev.name}</strong>
                      <div>
                        <em>{ev.role}</em>
                        {ev.monthYear && <time>{ev.monthYear}</time>}
                      </div>
                      {ev.venue && <small>{ev.venue}</small>}
                    </li>
                  ))}
                </ul>
              </div>
            </Html>
          </group>
        )}

        {cityLights.map((city, index) => (
          <sprite
            key={index}
            ref={(node) => { cityRefs.current[index] = node }}
            position={city.local}
            scale={[city.size, city.size, 1]}
          >
            <spriteMaterial map={glow} color="#ffcf8a" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </sprite>
        ))}

        <KolkataBeacon showLabel={activeStation === 6 && !panelOpen} />
      </group>

      {/* Restrained emerald-cyan Aurora Borealis ribbon along Earth's Night-side polar horizon */}
      <AuroraRibbon opacity={auroraOpacity} />

      <mesh>
        <sphereGeometry args={[EARTH_RADIUS * 1.006, 96, 96]} />
        <shaderMaterial
          uniforms={atmosphereUniforms}
          vertexShader={WORLD_VERTEX}
          fragmentShader={ATMOSPHERE_RIM_FRAGMENT}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <mesh>
        <sphereGeometry args={[EARTH_RADIUS * 1.14, 96, 96]} />
        <shaderMaterial
          uniforms={atmosphereUniforms}
          vertexShader={WORLD_VERTEX}
          fragmentShader={ATMOSPHERE_HALO_FRAGMENT}
          side={BackSide}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <sprite scale={[10.8, 10.8, 1]}>
        <spriteMaterial map={glow} color="#2f66ff" transparent opacity={0.18} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>

      {dayActive && <DayConstellation interactive={!panelOpen || Boolean(journeyState.focusedSatelliteId)} earthGroup={earthGroup} onSelect={onSelectAchievement} />}
      {nightActive && <NightConstellation interactive={!panelOpen || Boolean(journeyState.focusedSatelliteId)} onSelect={onSelectCredential} />}
    </group>
  )
}
