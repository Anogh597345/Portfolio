import { AdditiveBlending, DoubleSide, Vector2 } from 'three'
import type { Group, MeshBasicMaterial, ShaderMaterial } from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

import { SIMPLEX_3D, UV_VERTEX } from './glsl'
import { journeyState } from './journeyState'
import { EARTH_RADIUS } from './poses'
import { useLowPower } from './quality'
import { getFoilMaps, getSolarPanelMaps } from './textures'

const FOIL_NORMAL = new Vector2(1.1, 1.1)
const FOIL_NORMAL_SOFT = new Vector2(0.75, 0.75)
const PANEL_NORMAL = new Vector2(0.85, 0.85)
const PANEL_EMISSIVE = '#0a2046'

// Restrained emerald-cyan GLSL Aurora Borealis curtain along Earth's dark upper polar horizon.
const AURORA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  ${SIMPLEX_3D}

  void main() {
    float x = vUv.x * 6.2831853;
    float y = vUv.y;
    // Soft curtain folds waving silently along the polar rim
    float wave = snoise(vec3(cos(x) * 2.4, sin(x) * 2.4, uTime * 0.14)) * 0.5 + 0.5;
    float streaks = pow(clamp(snoise(vec3(cos(x) * 6.5, sin(x) * 6.5, y * 1.4 - uTime * 0.22)) * 0.5 + 0.5, 0.0, 1.0), 2.4);
    float vertical = smoothstep(0.0, 0.22, y) * smoothstep(1.0, 0.18, y);
    float fadeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);

    vec3 emerald = vec3(0.08, 0.72, 0.56);
    vec3 cyan = vec3(0.2, 0.82, 0.92);
    vec3 col = mix(emerald, cyan, smoothstep(0.25, 0.88, y));
    float intensity = (0.35 + 0.65 * streaks) * (0.45 + 0.55 * wave) * vertical * fadeX;
    float alpha = intensity * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col * intensity * 1.25, alpha);
  }
`

/** Subtle 3D Aurora Borealis ribbon hovering above Earth's dark northern horizon on the Night side. */
export function AuroraRibbon({ opacity }: { opacity: number }) {
  const mat = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uOpacity: { value: 0 } }), [])

  useFrame(({ clock }) => {
    if (!mat.current) return
    mat.current.uniforms.uTime!.value = journeyState.reducedMotion ? 0 : clock.elapsedTime
    mat.current.uniforms.uOpacity!.value = opacity
  })

  if (opacity <= 0.005) return null
  return (
    <mesh position={[0, EARTH_RADIUS * 0.82, 0.35]} rotation={[0.32, -0.3, 0.1]} renderOrder={2}>
      <cylinderGeometry args={[EARTH_RADIUS * 0.66, EARTH_RADIUS * 0.56, 0.78, 64, 1, true, Math.PI * 0.12, Math.PI * 0.76]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={UV_VERTEX}
        fragmentShader={AURORA_FRAGMENT}
        side={DoubleSide}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  )
}

/* ---------- shared spacecraft materials & micro-parts ---------- */

/** Crinkled gold Kapton MLI thermal foil (high metalness, low-mid roughness). */
function GoldFoilMaterial({ color = '#d8a246', normalScale = FOIL_NORMAL }: { color?: string; normalScale?: Vector2 }) {
  const foil = useMemo(getFoilMaps, [])
  return (
    <meshStandardMaterial
      color={color}
      metalness={0.85}
      roughness={0.28}
      normalMap={foil.normalMap}
      normalScale={normalScale}
      roughnessMap={foil.roughnessMap}
    />
  )
}

/** Brushed spacecraft-grade titanium / aluminium. */
function TitaniumMaterial({ color = '#b7c0ce', metalness = 0.9, roughness = 0.3 }: { color?: string; metalness?: number; roughness?: number }) {
  return <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
}

function Strobe({
  position,
  color = [3.6, 0.4, 0.28],
  speed = 2.4,
  phase = 0,
  size = 0.011,
}: {
  position: [number, number, number]
  color?: [number, number, number]
  speed?: number
  phase?: number
  size?: number
}) {
  const mat = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (!mat.current) return
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const blink = Math.pow(Math.max(0, Math.sin(t * speed + phase)), 10)
    const k = 0.32 + 0.68 * blink
    mat.current.color.setRGB(color[0] * k, color[1] * k, color[2] * k)
  })
  return (
    <mesh position={position}>
      <sphereGeometry args={[size, 8, 8]} />
      <meshBasicMaterial ref={mat} color="#ffffff" toneMapped={false} />
    </mesh>
  )
}

/** Articulated photovoltaic wing: outer mast, root hinge, aluminium backplane trusses, segmented cells. */
function SolarWing({
  side,
  panels = 3,
  width = 0.22,
  depth = 0.28,
  hovered,
}: {
  side: 1 | -1
  panels?: number
  width?: number
  depth?: number
  hovered: boolean
}) {
  const maps = useMemo(getSolarPanelMaps, [])
  const lowPower = useLowPower()
  const n = lowPower ? Math.min(2, panels) : panels
  const step = width + 0.014
  const start = 0.11
  const total = start + n * step + 0.01
  return (
    <group scale={[side, 1, 1]}>
      {/* Deployable mast */}
      <mesh position={[total / 2, 0.022, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.009, 0.009, total, 8]} />
        <TitaniumMaterial color="#9aa4b4" roughness={0.34} />
      </mesh>
      {/* Root gimbal + rotary hinge */}
      <mesh position={[0.055, 0, 0]}>
        <boxGeometry args={[0.08, 0.055, 0.062]} />
        <TitaniumMaterial color="#7d8798" roughness={0.36} />
      </mesh>
      <mesh position={[0.055, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.021, 0.021, 0.074, 12]} />
        <TitaniumMaterial color="#c2cad6" />
      </mesh>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position={[start + i * step + width / 2, 0, 0]}>
          {/* Aluminium perimeter frame / backplane */}
          <mesh position={[0, -0.007, 0]}>
            <boxGeometry args={[width + 0.02, 0.008, depth + 0.02]} />
            <TitaniumMaterial color="#a8b2c1" roughness={0.38} />
          </mesh>
          {/* Silicon cell array */}
          <mesh>
            <boxGeometry args={[width, 0.013, depth]} />
            <meshStandardMaterial
              map={maps.map}
              normalMap={maps.normalMap}
              normalScale={PANEL_NORMAL}
              roughnessMap={maps.roughnessMap}
              metalness={0.72}
              roughness={0.3}
              emissive={PANEL_EMISSIVE}
              emissiveIntensity={hovered ? 0.42 : 0.16}
            />
          </mesh>
          {/* Inter-panel hinge knuckle */}
          {i > 0 && (
            <mesh position={[-step / 2, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.058, 10]} />
              <TitaniumMaterial color="#8a94a5" />
            </mesh>
          )}
        </group>
      ))}
      {/* Tip latch */}
      <mesh position={[total - 0.016, 0.02, 0]}>
        <boxGeometry args={[0.02, 0.04, 0.048]} />
        <TitaniumMaterial color="#8a94a5" />
      </mesh>
    </group>
  )
}

/** High-gain parabolic comms dish with rim ring and feed horn. */
function ParabolicDish({ radius = 0.1, tone = '#d9e0ea' }: { radius?: number; tone?: string }) {
  const cap = Math.PI * 0.34
  const rimY = Math.cos(cap) * radius
  const rimR = Math.sin(cap) * radius
  return (
    <group>
      <mesh>
        <sphereGeometry args={[radius, 20, 10, 0, Math.PI * 2, 0, cap]} />
        <meshStandardMaterial color={tone} metalness={0.82} roughness={0.26} side={DoubleSide} />
      </mesh>
      <mesh position={[0, rimY, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[rimR, 0.0055, 6, 20]} />
        <TitaniumMaterial color="#e8edf4" roughness={0.28} />
      </mesh>
      {/* Waveguide feed strut + receiver horn */}
      <mesh position={[0, radius * 0.72, 0]}>
        <cylinderGeometry args={[0.007, 0.01, radius * 0.6, 8]} />
        <TitaniumMaterial color="#98a2b2" />
      </mesh>
      <mesh position={[0, radius * 1.06, 0]}>
        <coneGeometry args={[radius * 0.16, radius * 0.2, 10]} />
        <TitaniumMaterial color="#f0d6a2" roughness={0.3} />
      </mesh>
    </group>
  )
}

/** Slender instrument boom with base collar and sensor head. */
function SensorBoom({
  position,
  rotation = [0, 0, 0],
  length = 0.24,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  length?: number
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.014, 0]}>
        <cylinderGeometry args={[0.022, 0.026, 0.028, 10]} />
        <TitaniumMaterial color="#8c96a6" roughness={0.34} />
      </mesh>
      <mesh position={[0, length / 2, 0]}>
        <cylinderGeometry args={[0.007, 0.01, length, 8]} />
        <TitaniumMaterial color="#c4ccd8" roughness={0.32} />
      </mesh>
      <mesh position={[0, length + 0.018, 0]}>
        <boxGeometry args={[0.048, 0.042, 0.048]} />
        <TitaniumMaterial color="#dfe5ee" roughness={0.3} />
      </mesh>
      <mesh position={[0, length + 0.018, 0.028]}>
        <sphereGeometry args={[0.013, 10, 10]} />
        <TitaniumMaterial color="#2a3342" metalness={0.6} roughness={0.18} />
      </mesh>
    </group>
  )
}

/** White thermal radiator fins with dark mounting ribs. */
function RadiatorFin({
  position,
  rotation = [0, 0, 0],
  hovered,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  hovered: boolean
}) {
  return (
    <group position={position} rotation={rotation}>
      {[-0.018, 0.018].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0.16, 0, 0]}>
          <boxGeometry args={[0.17, 0.006, 0.105]} />
          <meshStandardMaterial color="#e4e9f0" metalness={0.38} roughness={0.52} emissive="#1a2233" emissiveIntensity={hovered ? 0.5 : 0.18} />
        </mesh>
      ))}
      <mesh>
        <boxGeometry args={[0.175, 0.036, 0.012]} />
        <TitaniumMaterial color="#7f8999" />
      </mesh>
    </group>
  )
}

/* ---------- Act 04 spacecraft ---------- */

/** SIH 2025 Flagship Orbital Space Station: gold-foil core, lattice truss, cross arrays, dish, booms & beacons. */
export function FlagshipStation({ hovered }: { hovered: boolean }) {
  const dishRef = useRef<Group>(null)
  const lowPower = useLowPower()

  useFrame(({ clock }) => {
    if (dishRef.current) dishRef.current.rotation.y = journeyState.reducedMotion ? 0 : clock.elapsedTime * 0.5
  })

  return (
    <group scale={hovered ? 1.1 : 1}>
      {/* Central pressurised gold MLI thermal-foil module */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.115, 0.115, 0.44, 24]} />
        <GoldFoilMaterial color="#d8a246" />
      </mesh>
      {/* Titanium docking collars */}
      {[-0.228, 0.228].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.124, 0.124, 0.042, 24]} />
          <TitaniumMaterial color="#b3bccb" />
        </mesh>
      ))}
      {/* Foil step bands */}
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.119, 0.119, 0.016, 24]} />
          <GoldFoilMaterial color="#c08a2e" normalScale={FOIL_NORMAL_SOFT} />
        </mesh>
      ))}

      {/* Modular lattice truss spine */}
      <mesh>
        <boxGeometry args={[1.44, 0.034, 0.034]} />
        <TitaniumMaterial color="#9aa4b4" roughness={0.34} />
      </mesh>
      <mesh position={[0, -0.078, 0]}>
        <boxGeometry args={[1.36, 0.014, 0.014]} />
        <TitaniumMaterial color="#8791a2" roughness={0.36} />
      </mesh>
      {Array.from({ length: lowPower ? 5 : 7 }).map((_, i) => {
        const x = -0.6 + i * (1.2 / (lowPower ? 4 : 6))
        return (
          <mesh key={i} position={[x, -0.039, 0]} rotation={[0.72 * (i % 2 ? 1 : -1), 0, 0]}>
            <boxGeometry args={[0.013, 0.094, 0.013]} />
            <TitaniumMaterial color="#7e8899" roughness={0.38} />
          </mesh>
        )
      })}

      {/* Cross-mounted laboratory module */}
      <group position={[0, 0.078, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.062, 0.062, 0.42, 20]} />
          <GoldFoilMaterial color="#dda94e" />
        </mesh>
        {[-0.215, 0.215].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.03, 20]} />
            <TitaniumMaterial color="#c9d0dc" />
          </mesh>
        ))}
      </group>

      {/* Main twin deployed solar wings (port & starboard) */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 0.66, 0, 0]}>
          <SolarWing side={side} panels={3} width={0.22} depth={0.28} hovered={hovered} />
        </group>
      ))}
      {/* Secondary cross arrays along the lab module */}
      <group position={[0, 0.078, 0]} rotation={[0, Math.PI / 2, 0]}>
        {([-1, 1] as const).map((side) => (
          <group key={side} position={[side * 0.22, 0, 0]}>
            <SolarWing side={side} panels={2} width={0.18} depth={0.22} hovered={hovered} />
          </group>
        ))}
      </group>

      {/* Chimney + rotating high-gain parabolic dish */}
      <mesh position={[0.09, 0.15, 0.04]}>
        <cylinderGeometry args={[0.016, 0.022, 0.09, 10]} />
        <TitaniumMaterial color="#9aa4b4" />
      </mesh>
      <group ref={dishRef} position={[0.09, 0.2, 0.04]} rotation={[0.42, 0, 0]}>
        <ParabolicDish radius={0.105} />
      </group>

      {/* Instrument sensor booms */}
      <SensorBoom position={[-0.17, -0.11, 0.06]} rotation={[2.5, 0, 0.5]} length={0.2} />
      <SensorBoom position={[0.17, 0.005, -0.06]} rotation={[-0.5, 0, -0.55]} length={0.17} />

      {/* Thermal radiator fins */}
      <RadiatorFin position={[-0.3, 0.02, -0.1]} rotation={[0.2, 0.35, -0.1]} hovered={hovered} />
      <RadiatorFin position={[0.3, 0.02, 0.1]} rotation={[-0.2, -0.35, 0.1]} hovered={hovered} />

      {/* Nav strobes: warm core beacon, red port tip, white starboard tip */}
      <Strobe position={[0, -0.135, 0.08]} color={[4.2, 2.6, 1.2]} speed={1.7} size={0.016} />
      <Strobe position={[lowPower ? 0.98 : 1.44, 0.02, 0.16]} color={[4.4, 0.42, 0.28]} speed={2.3} phase={0.4} />
      <Strobe position={[lowPower ? -0.98 : -1.44, 0.02, -0.16]} color={[5.2, 5.6, 6.2]} speed={2.3} phase={2.4} />
    </group>
  )
}

/** Detailed 3D gold-foil & titanium satellite for the other 5 Day-side Achievements. */
export function GoldFoilSatellite({ hovered }: { hovered: boolean }) {
  const lowPower = useLowPower()
  return (
    <group scale={hovered ? 1.16 : 1}>
      {/* Octagonal gold MLI thermal-foil bus */}
      <mesh rotation={[0, Math.PI / 8, 0]}>
        <cylinderGeometry args={[0.098, 0.098, 0.2, 8]} />
        <GoldFoilMaterial color="#d8a246" />
      </mesh>
      {/* Crinkled foil apron bands top and bottom */}
      <mesh position={[0, 0.105, 0]} rotation={[0, Math.PI / 8, 0]}>
        <cylinderGeometry args={[0.104, 0.1, 0.035, 8]} />
        <GoldFoilMaterial color="#c48d31" normalScale={FOIL_NORMAL_SOFT} />
      </mesh>
      <mesh position={[0, -0.105, 0]} rotation={[0, Math.PI / 8, 0]}>
        <cylinderGeometry args={[0.1, 0.104, 0.035, 8]} />
        <GoldFoilMaterial color="#c48d31" normalScale={FOIL_NORMAL_SOFT} />
      </mesh>

      {/* Titanium upper deck + collar */}
      <mesh position={[0, 0.135, 0]}>
        <cylinderGeometry args={[0.062, 0.078, 0.045, 16]} />
        <TitaniumMaterial color="#c4ccd8" />
      </mesh>
      {/* High-gain dish with feed horn */}
      <mesh position={[0, 0.16, 0.012]}>
        <cylinderGeometry args={[0.01, 0.014, 0.04, 8]} />
        <TitaniumMaterial color="#98a2b2" />
      </mesh>
      <group position={[0, 0.185, 0.03]} rotation={[0.58, 0, 0]}>
        <ParabolicDish radius={0.078} />
      </group>

      {/* Segmented twin solar arrays */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 0.1, 0, 0]}>
          <SolarWing side={side} panels={3} width={0.2} depth={0.24} hovered={hovered} />
        </group>
      ))}

      {/* Nadir sensor boom */}
      <SensorBoom position={[0.02, -0.125, 0.03]} rotation={[Math.PI, 0, 0.18]} length={0.2} />

      {/* Side thermal radiator */}
      <RadiatorFin position={[0, 0.01, -0.1]} rotation={[0.1, 0, 0]} hovered={hovered} />

      {/* Cold-gas thruster nozzles */}
      {([-0.045, 0.045] as const).map((x) => (
        <mesh key={x} position={[x, -0.142, -0.02]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.016, 0.03, 10, 1, true]} />
          <TitaniumMaterial color="#5b6474" roughness={0.42} />
        </mesh>
      ))}

      {/* Nav strobes */}
      <Strobe position={[0, -0.176, 0.02]} color={[4.2, 2.6, 1.2]} speed={1.9} size={0.013} />
      <Strobe position={[lowPower ? 0.68 : 0.83, 0.02, 0.14]} color={[4.4, 0.42, 0.28]} speed={2.5} phase={0.7} />
    </group>
  )
}

/** Sleek 3D Titanium Optical-Relay Satellite for the 8 Night-side Certifications. */
export function TitaniumRelaySatellite({ hovered }: { hovered: boolean }) {
  const lowPower = useLowPower()
  return (
    <group scale={hovered ? 1.16 : 1}>
      {/* Dark titanium bus */}
      <mesh>
        <boxGeometry args={[0.15, 0.12, 0.22]} />
        <TitaniumMaterial color="#2c3545" metalness={0.92} roughness={0.26} />
      </mesh>
      {/* Gold Kapton MLI blanket wrapped over the bus */}
      <mesh position={[0, 0.0, -0.012]}>
        <boxGeometry args={[0.156, 0.094, 0.15]} />
        <GoldFoilMaterial color="#c9973c" normalScale={FOIL_NORMAL_SOFT} />
      </mesh>
      {/* Edge frames */}
      <mesh position={[0, 0.062, 0]}>
        <boxGeometry args={[0.16, 0.008, 0.23]} />
        <TitaniumMaterial color="#8b95a6" />
      </mesh>
      <mesh position={[0, -0.062, 0]}>
        <boxGeometry args={[0.16, 0.008, 0.23]} />
        <TitaniumMaterial color="#8b95a6" />
      </mesh>

      {/* Optical relay telescope aperture */}
      <group position={[0, 0, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.052, 0.058, 0.045, 18]} />
          <TitaniumMaterial color="#7d8798" roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.026, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.018, 18]} />
          <meshStandardMaterial color="#0a1626" metalness={0.7} roughness={0.12} />
        </mesh>
        <mesh position={[0, -0.036, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.006, 18]} />
          <meshBasicMaterial color={hovered ? '#d9f4ff' : '#5ec8ff'} toneMapped={false} />
        </mesh>
      </group>

      {/* Segmented deep-blue solar wings */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * 0.09, 0, 0]}>
          <SolarWing side={side} panels={3} width={0.2} depth={0.22} hovered={hovered} />
        </group>
      ))}

      {/* Top relay dish */}
      <mesh position={[0, 0.078, -0.02]}>
        <cylinderGeometry args={[0.01, 0.015, 0.036, 8]} />
        <TitaniumMaterial color="#8e98a8" />
      </mesh>
      <group position={[0, 0.098, -0.02]} rotation={[-0.42, 0, 0]}>
        <ParabolicDish radius={0.068} tone="#cfd7e2" />
      </group>

      {/* Sensor boom + stacked radiator fins */}
      <SensorBoom position={[-0.045, -0.07, 0.02]} rotation={[Math.PI, 0, 0.24]} length={0.16} />
      <RadiatorFin position={[0, 0.01, -0.125]} rotation={[0, 0, 0]} hovered={hovered} />

      {/* Ice-blue status LED + red strobe */}
      <Strobe position={[0.06, 0.075, -0.06]} color={[0.9, 3.4, 4.6]} speed={1.6} size={0.013} />
      <Strobe position={[lowPower ? 0.62 : 0.76, 0.02, -0.12]} color={[4.4, 0.42, 0.28]} speed={2.6} phase={1.2} />
    </group>
  )
}
