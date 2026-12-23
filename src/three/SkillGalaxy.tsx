import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  LineBasicMaterial,
  MathUtils,
  Vector3,
} from 'three'
import type { Group, MeshBasicMaterial, ShaderMaterial, SpriteMaterial } from 'three'
import type { CSSProperties } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'

import { SKILL_GROUPS, type SkillGroup } from '../content'
import { SIMPLEX_3D, UV_VERTEX } from './glsl'
import { journeyState, smoothstep } from './journeyState'
import { GlowingOrbs, createOrbGeometry, mulberry32 } from './Orbs'
import { SKILL_CENTER } from './poses'
import { useLowPower } from './quality'
import { getGlowTexture, getStarFlareTexture } from './textures'

const TAU = Math.PI * 2

/** Frame-scoped occupancy map so floating skill labels never overlap or clip. */
const labelOccupancy = { frame: -1, rects: [] as { x0: number; y0: number; x1: number; y1: number }[] }

/** Multi-layered tilted orbital planes around the central black hole. */
const RINGS = [
  { radius: 5.95, rot: [1.04, 0.0, 0.12] as [number, number, number] },
  { radius: 6.85, rot: [0.78, 0.5, -0.2] as [number, number, number] },
  { radius: 7.75, rot: [1.16, -0.5, 0.16] as [number, number, number] },
  { radius: 8.65, rot: [0.92, 0.9, -0.12] as [number, number, number] },
  { radius: 9.55, rot: [1.08, -0.8, 0.08] as [number, number, number] },
]

// Gargantua-inspired accretion disk: continuous azimuthal streaks sampled on a
// cylinder (no radial high-frequency detail, so no moire on the grazing plane),
// soft smoothstep radial falloff and warm-gold / ice-white Doppler beaming.
const DISK_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uAccel;
  varying vec2 vUv;

  ${SIMPLEX_3D}

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.165 || r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float spin = uTime * 0.42 + uAccel * 3.8;

    // Differential Keplerian shear: inner lanes wind faster than outer lanes.
    float omega = 0.9 + 1.15 / (r + 0.24);
    float az = ang - spin * omega + log(r + 0.075) * 2.35;

    // Azimuthal streak sampling: cos/sin run around the ring, so the field is
    // seamless across the atan branch cut and stays smooth when viewed edge-on.
    float laneBroad = snoise(vec3(cos(az), sin(az), r * 1.35) * vec3(1.45, 1.45, 0.9));
    float laneFine = snoise(vec3(cos(az * 2.0 + 0.9), sin(az * 2.0 + 0.9), r * 1.2 + 7.3) * vec3(2.1, 2.1, 0.8) + vec3(3.1, -1.7, 0.0));
    float laneWisp = snoise(vec3(cos(az * 3.0 - 2.1), sin(az * 3.0 - 2.1), r * 1.6 + 13.7) * vec3(3.4, 3.4, 0.7) + vec3(-5.2, 2.4, 0.0));
    float lanes = clamp(0.5 + 0.3 * laneBroad + 0.12 * laneFine + 0.04 * laneWisp, 0.0, 1.0);

    // Smooth radial density profile: hot inner edge, silky outer fade.
    float innerEdge = smoothstep(0.175, 0.255, r);
    float outerFade = 1.0 - smoothstep(0.52, 1.0, r);
    float radial = innerEdge * outerFade;
    float hotRim = exp(-pow((r - 0.255) / 0.055, 2.0));
    float warmBelt = exp(-pow((r - 0.40) / 0.20, 2.0));
    float outerHaze = smoothstep(0.42, 0.80, r);

    // Relativistic Doppler beaming: the approaching side is brighter and ice-white,
    // the receding side is dimmer and warm gold.
    float dop = cos(ang - 0.52);
    float beam = mix(0.58, 1.34, smoothstep(-0.85, 0.9, dop));
    vec3 dopTint = mix(vec3(1.0, 0.8, 0.56), vec3(0.86, 0.95, 1.0), smoothstep(-0.5, 0.85, dop));

    vec3 ice = vec3(0.62, 0.82, 1.0);
    vec3 white = vec3(1.0, 0.95, 0.86);
    vec3 gold = vec3(1.0, 0.72, 0.36);
    vec3 grad = mix(gold, ice, smoothstep(0.24, 0.58, r));
    grad = mix(grad, white, clamp(hotRim * 1.1 + pow(lanes, 2.2) * 0.42, 0.0, 1.0));

    float streak = 0.26 + 0.8 * pow(lanes, 1.45);
    float density = innerEdge * outerFade * (hotRim * 1.3 + warmBelt * 0.5 + outerHaze * 0.18);
    vec3 col = grad * dopTint * beam * density * streak * (1.0 + uAccel * 0.7);
    float alpha = radial * (0.1 + 0.82 * pow(lanes, 1.4)) * beam * (1.0 + hotRim * 0.3) * uOpacity;
    alpha = clamp(alpha, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

// Gravitational lensing photon ring + vertical arch halo.
const HALO_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uAccel;
  varying vec2 vUv;

  ${SIMPLEX_3D}

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.22 || r > 1.0) discard;
    float ang = atan(p.y, p.x);
    float n = snoise(vec3(cos(ang) * 2.0, sin(ang) * 2.0, uTime * 0.35)) * 0.5 + 0.5;
    float ringWidth = 0.042 + uAccel * 0.012;
    float photon = exp(-pow((r - 0.34) / ringWidth, 2.0)) * smoothstep(0.28, 0.325, r);
    float arch = exp(-pow((r - 0.48) / 0.14, 2.0)) * (0.28 + 0.72 * pow(abs(sin(ang)), 1.6));
    float fade = smoothstep(1.0, 0.72, r);
    vec3 col = mix(vec3(0.56, 0.78, 1.0), vec3(1.0, 0.84, 0.56), smoothstep(0.62, 0.34, r));
    col *= (photon * 1.02 + arch * (0.42 + 0.36 * n)) * fade * (1.0 + uAccel * 0.6);
    float alpha = clamp((photon * 0.68 + arch * 0.48) * fade, 0.0, 1.0) * uOpacity * (1.0 + uAccel * 0.2);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

type Orbit = {
  key: string
  item: string
  group: SkillGroup
  ring: number
  baseAngle: number
  radius: number
  speed: number
  size: number
  startPull: number
}

function setHoverCursor(on: boolean) {
  document.documentElement.classList.toggle('is-hovering-3d', on)
}

/** Central Gargantua-style black hole: pitch-black horizon, blazing photon ring, fibrous disk. */
function SkillBlackHole({ lowPower }: { lowPower: boolean }) {
  const root = useRef<Group>(null)
  const diskMat = useRef<ShaderMaterial>(null)
  const haloMat = useRef<ShaderMaterial>(null)
  const diskUniforms = useMemo(() => ({ uTime: { value: 0 }, uOpacity: { value: 0 }, uAccel: { value: 0 } }), [])
  const haloUniforms = useMemo(() => ({ uTime: { value: 0 }, uOpacity: { value: 0 }, uAccel: { value: 0 } }), [])

  useFrame(({ clock }) => {
    if (!root.current) return
    const p = journeyState.progress
    const emerge = smoothstep(6.62, 6.94, p)
    const collapse = smoothstep(7.68, 7.88, p)
    const opacity = Math.pow(emerge, 1.15) * (1 - collapse)
    root.current.visible = opacity > 0.004
    const scaleIn = 0.56 + 0.44 * (1 - Math.pow(1 - emerge, 2.4))
    const scale = scaleIn * (1 - collapse * 0.94) * 1.38
    root.current.scale.setScalar(Math.max(0.001, scale))

    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const accel = smoothstep(7.02, 7.66, p)
    if (diskMat.current) {
      diskMat.current.uniforms.uTime!.value = t
      diskMat.current.uniforms.uOpacity!.value = opacity * 0.9
      diskMat.current.uniforms.uAccel!.value = accel
    }
    if (haloMat.current) {
      haloMat.current.uniforms.uTime!.value = t
      haloMat.current.uniforms.uOpacity!.value = opacity * 0.78
      haloMat.current.uniforms.uAccel!.value = accel
    }
  })

  return (
    <group ref={root} visible={false}>
      {/* Pitch-black event horizon occluder */}
      <mesh renderOrder={3}>
        <sphereGeometry args={[1.18, 48, 36]} />
        <meshBasicMaterial color="#000000" toneMapped={false} />
      </mesh>
      {/* Gravitational lensing vertical arch halo */}
      <mesh renderOrder={2}>
        <planeGeometry args={[8.6, 8.6]} />
        <shaderMaterial
          ref={haloMat}
          uniforms={haloUniforms}
          vertexShader={UV_VERTEX}
          fragmentShader={HALO_FRAGMENT}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      {/* Primary tilted fibrous accretion disk */}
      <mesh rotation={[Math.PI * 0.44, 0, -0.14]} renderOrder={4}>
        <planeGeometry args={[8.2, 8.2]} />
        <shaderMaterial
          ref={diskMat}
          uniforms={diskUniforms}
          defines={{ OCTAVES: lowPower ? 2 : 3 }}
          vertexShader={UV_VERTEX}
          fragmentShader={DISK_FRAGMENT}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function SkillCelestial({ orbit, revealStart }: { orbit: Orbit; revealStart: number }) {
  const node = useRef<Group>(null)
  const visual = useRef<Group>(null)
  const orbMat = useRef<MeshBasicMaterial>(null)
  const glowMat = useRef<SpriteMaterial>(null)
  const haloMat = useRef<SpriteMaterial>(null)
  const flareMat = useRef<SpriteMaterial>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const angleRef = useRef(orbit.baseAngle)
  const tmpWorld = useRef(new Vector3())
  const hoverMix = useRef(0)
  const hoveredRef = useRef(false)
  const [hovered, setHovered] = useState(false)
  const glow = useMemo(getGlowTexture, [])
  const flare = useMemo(getStarFlareTexture, [])
  const tint = useMemo(() => new Color(orbit.group.color).lerp(new Color('#ffd9a4'), 0.22), [orbit.group.color])
  const coreTint = useMemo(() => new Color('#fff6e6'), [])

  useEffect(() => () => setHoverCursor(false), [])

  useFrame((state, delta) => {
    if (!node.current || !visual.current) return
    const dt = Math.min(delta, 0.05)
    const p = journeyState.progress
    const reduced = journeyState.reducedMotion

    // Gentle Keplerian orbital drift; hovering slows this star's orbit slightly.
    const hoverSpeed = hoveredRef.current ? 0.3 : 1
    angleRef.current += dt * orbit.speed * (reduced ? 0.3 : 1) * hoverSpeed

    const start = orbit.startPull
    const pull = smoothstep(start, start + 0.42, p)
    const rNorm = Math.pow(Math.max(0, 1 - pull), 1.35)
    const radius = orbit.radius * rNorm
    // Keplerian angular speedup + tighter spiral while falling into the singularity.
    const angle = angleRef.current + pull * pull * (2.6 + 1.8 / (rNorm + 0.22))
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    node.current.position.set(x, y, 0)

    hoverMix.current = MathUtils.damp(hoverMix.current, hoveredRef.current ? 1 : 0, 9, dt)
    const mix = hoverMix.current

    const starReveal = smoothstep(revealStart, revealStart + 0.24, p)
    const absorbed = 1 - smoothstep(0.88, 1.0, pull)
    const filter = journeyState.highlightedSkills
    const filtering = filter !== null && filter.length > 0
    const matches =
      !filtering ||
      filter!.some((f) => orbit.item.toLowerCase().includes(f.toLowerCase()) || f.toLowerCase().includes(orbit.item.toLowerCase()))
    const filterBoost = filtering ? (matches ? 1.34 : 0.26) : 1
    const base = orbit.size * (0.28 + 0.72 * Math.pow(starReveal, 0.85)) * (1 + mix * 0.18) * filterBoost * absorbed * starReveal

    visual.current.visible = base > 0.012
    // Tidal spaghettification: stretch radially along the orbit direction while pulled in.
    visual.current.rotation.z = angle
    visual.current.scale.set(base * (1 + pull * 2.9), base * (1 - pull * 0.34), base)

    const glowStrength = (filtering && !matches ? 0.22 : 1) * (1 - pull * 0.9)
    if (glowMat.current) glowMat.current.opacity = (0.72 + mix * 0.42) * glowStrength
    if (haloMat.current) haloMat.current.opacity = (0.3 + mix * 0.36 + pull * 0.22) * glowStrength
    if (flareMat.current) flareMat.current.opacity = (0.42 + mix * 0.5 + pull * 0.35) * glowStrength
    if (orbMat.current) orbMat.current.color.copy(coreTint).lerp(tint, 0.25 + mix * 0.35)

    if (labelRef.current) {
      let labelAlpha =
        starReveal *
        (1 - smoothstep(0.28, 0.62, pull)) *
        (filtering ? (matches ? 1 : 0.16) : 1) *
        (hoveredRef.current ? 1 : 0.86)

      if (labelAlpha > 0.02) {
        const frameKey = Math.round(state.clock.elapsedTime * 1000)
        if (frameKey !== labelOccupancy.frame) {
          labelOccupancy.frame = frameKey
          labelOccupancy.rects.length = 0
        }
        // Project the label's real DOM anchor (Html offset [0.26, 0.2, 0]) to screen space.
        const narrow = state.size.width < 768
        const vw = state.size.width
        const vh = state.size.height
        node.current.updateWorldMatrix(true, false)
        tmpWorld.current.set(0.26, 0.2, 0)
        node.current.localToWorld(tmpWorld.current)
        tmpWorld.current.project(state.camera)
        const x0 = (tmpWorld.current.x * 0.5 + 0.5) * vw
        const y0 = (-tmpWorld.current.y * 0.5 + 0.5) * vh
        const x1 = x0 + orbit.item.length * (narrow ? 4.35 : 5.05) + (narrow ? 12 : 10)
        const y1 = y0 + (narrow ? 9.5 : 10.5)
        const topSafe = narrow ? 76 : 82
        const bottomSafe = vh - (narrow ? 86 : 56)
        const inView = x0 > 6 && x1 < vw - 6 && y0 > topSafe && y1 < bottomSafe && tmpWorld.current.z < 1
        if (!inView) {
          labelAlpha = 0
        } else if (!hoveredRef.current) {
          const gx = narrow ? 3 : 2
          const gy = narrow ? 2 : 1
          const collides = labelOccupancy.rects.some((r) => x0 < r.x1 + gx && x1 > r.x0 - gx && y0 < r.y1 + gy && y1 > r.y0 - gy)
          if (collides) labelAlpha = 0
          else labelOccupancy.rects.push({ x0, y0, x1, y1 })
        } else {
          labelOccupancy.rects.push({ x0, y0, x1, y1 })
        }
      }

      const show = labelAlpha > 0.02
      labelRef.current.style.opacity = labelAlpha.toFixed(2)
      labelRef.current.style.visibility = show ? 'visible' : 'hidden'
      labelRef.current.dataset.hover = hovered ? 'true' : 'false'
    }
  })

  const enter = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    hoveredRef.current = true
    setHovered(true)
    setHoverCursor(true)
  }
  const leave = () => {
    hoveredRef.current = false
    setHovered(false)
    setHoverCursor(false)
  }

  return (
    <group ref={node} position={[Math.cos(orbit.baseAngle) * orbit.radius, Math.sin(orbit.baseAngle) * orbit.radius, 0]}>
      <group ref={visual} position={[0, 0, 0]}>
        <mesh>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshBasicMaterial ref={orbMat} color="#fff6e6" toneMapped={false} />
        </mesh>
        <sprite scale={[0.88, 0.88, 1]}>
          <spriteMaterial ref={glowMat} map={glow} color={tint} transparent opacity={0.72} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
        <sprite scale={[1.7, 1.7, 1]}>
          <spriteMaterial ref={haloMat} map={glow} color="#ffe8cc" transparent opacity={0.3} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
        <sprite scale={[1.35, 1.35, 1]}>
          <spriteMaterial ref={flareMat} map={flare} color={orbit.group.color} transparent opacity={0.42} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>

      <mesh onPointerOver={enter} onPointerOut={leave}>
        <sphereGeometry args={[0.26, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <Html position={[0.26, 0.2, 0]} zIndexRange={[42, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={labelRef} className="skill-celestial-label" style={{ '--accent': orbit.group.color } as CSSProperties}>
          <i aria-hidden="true" />
          {orbit.item}
        </div>
      </Html>
    </group>
  )
}

/** Act 05: pure centered 3D Black Hole orbited by Skill Celestials, absorbed into pitch black. */
export function SkillGalaxy() {
  const lowPower = useLowPower()
  const { size } = useThree()
  const narrow = size.width < 768
  const spin = useRef<Group>(null)
  const dustRef = useRef<Group>(null)
  const ringMats = useRef<(LineBasicMaterial | null)[]>([])

  const orbits = useMemo(() => {
    const rand = mulberry32(7731)
    const out: Orbit[] = []
    SKILL_GROUPS.forEach((group, ringIndex) => {
      const ring = RINGS[Math.min(ringIndex, RINGS.length - 1)]!
      const count = group.items.length
      const direction = ringIndex % 2 === 0 ? 1 : -1
      group.items.forEach((item, j) => {
        const radius = ring.radius + (rand() - 0.5) * 0.5
        out.push({
          key: `${group.id}-${item}`,
          item,
          group,
          ring: ringIndex,
          baseAngle: (j / count) * TAU + ringIndex * 0.83 + (rand() - 0.5) * 0.24,
          radius,
          speed: direction * (3.05 / Math.pow(radius, 1.45)),
          size: 0.82 + rand() * 0.4,
          startPull: 7.04 + ringIndex * 0.03 + (j % 3) * 0.018 + rand() * 0.02,
        })
      })
    })
    return out
  }, [])

  const ringGeos = useMemo(
    () =>
      RINGS.map((ring) => {
        const pts: number[] = []
        for (let i = 0; i <= 160; i++) {
          const a = (i / 160) * TAU
          pts.push(Math.cos(a) * ring.radius, Math.sin(a) * ring.radius, 0)
        }
        return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pts, 3))
      }),
    [],
  )

  const dustGeometry = useMemo(
    () =>
      createOrbGeometry({
        count: lowPower ? 44 : 96,
        seed: 8317,
        spread: [20, 14, 12],
        center: [0, 0, 0],
        size: [0.05, 0.15],
        palette: ['#cfdcff', '#a8dcff', '#ffe6c2', '#f6f9ff'],
        brightness: [0.3, 0.7],
      }),
    [lowPower],
  )

  useFrame(({ clock }, delta) => {
    const p = journeyState.progress
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const reveal = smoothstep(6.62, 6.96, p)
    const absorb = smoothstep(7.04, 7.68, p)

    if (spin.current) {
      spin.current.rotation.y = Math.sin(t * 0.07) * 0.1 * (1 - absorb * 0.8) + journeyState.parallaxX * 0.055 * (1 - absorb)
      spin.current.rotation.x = Math.sin(t * 0.05) * 0.035 * (1 - absorb) - journeyState.parallaxY * 0.03 * (1 - absorb)
      const parallax = 1 - absorb
      spin.current.position.x = MathUtils.damp(spin.current.position.x, journeyState.parallaxX * -0.22 * parallax, 3, dt)
      spin.current.position.y = MathUtils.damp(spin.current.position.y, journeyState.parallaxY * 0.16 * parallax, 3, dt)
    }

    ringMats.current.forEach((mat) => {
      if (mat) mat.opacity = 0.09 * reveal * (1 - absorb * 0.94)
    })

    if (dustRef.current) {
      const dustScale = Math.max(0.001, (0.7 + 0.3 * reveal) * (1 - absorb * 0.97))
      dustRef.current.scale.setScalar(dustScale)
      dustRef.current.rotation.z = absorb * 3.2
      dustRef.current.visible = reveal > 0.01 && absorb < 0.99
    }
  })

  return (
    <group position={SKILL_CENTER}>
      <group ref={spin} scale={narrow ? 0.46 : 1}>
        <SkillBlackHole lowPower={lowPower} />

        {RINGS.map((ring, ringIndex) => (
          <group key={ringIndex} rotation={ring.rot}>
            <lineLoop geometry={ringGeos[ringIndex]!}>
              <lineBasicMaterial
                ref={(mat) => {
                  ringMats.current[ringIndex] = mat
                }}
                color={SKILL_GROUPS[ringIndex]?.color ?? '#8fa6e0'}
                transparent
                opacity={0}
                depthWrite={false}
                blending={AdditiveBlending}
                toneMapped={false}
              />
            </lineLoop>
            {orbits
              .filter((o) => o.ring === ringIndex)
              .map((orbit) => (
                <SkillCelestial key={orbit.key} orbit={orbit} revealStart={6.61 + ringIndex * 0.02} />
              ))}
          </group>
        ))}

        <group ref={dustRef}>
          <GlowingOrbs geometry={dustGeometry} opacity={0.5} drift={0.1} />
        </group>
      </group>
    </group>
  )
}
